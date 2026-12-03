import type { VercelRequest, VercelResponse } from '@vercel/node';
import { json, method, readBody, requireUser, flwFetch, firebase } from '../../server/shared';

const PLANS:any={weekly:{amount:1.99,days:7},monthly:{amount:4,days:30},yearly:{amount:45,days:365}};
const refId=()=>`KVX-${Date.now().toString(36)}-${crypto.randomUUID().replace(/-/g,'').slice(0,12)}`;
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(!method(req,res,['POST']))return;
 try{
  const user=await requireUser(req), b=readBody(req), plan=String(b.plan||'');
  if(!PLANS[plan])return json(res,400,{error:'Unknown plan.'});
  const customer=b.customer,payment=b.payment_method;
  if(!customer?.email||!customer?.name?.first||!customer?.name?.last||!customer?.phone?.country_code||!customer?.phone?.number||!customer?.address?.city||!customer?.address?.country||!customer?.address?.line1||!customer?.address?.postal_code||!customer?.address?.state)return json(res,400,{error:'Customer name, email, phone, and billing address are required.'});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(customer.email))||!/^[0-9]{1,3}$/.test(String(customer.phone.country_code))||!/^[0-9]{7,10}$/.test(String(customer.phone.number)))return json(res,400,{error:'Enter a valid email and phone number including a separate country code.'});
  if(payment?.type!=='card'||!payment?.card?.nonce||!payment?.card?.encrypted_card_number||!payment?.card?.encrypted_expiry_month||!payment?.card?.encrypted_expiry_year||!payment?.card?.encrypted_cvv)return json(res,400,{error:'Only Flutterwave-encrypted card fields are accepted. Never send raw card details.'});
  const reference=refId();
  const idempotencyKey=crypto.randomUUID().replace(/-/g,'');
  const traceId=crypto.randomUUID().replace(/-/g,'');
  const configuredOrigin=process.env.APP_ORIGIN;
  if(!configuredOrigin) return json(res,500,{error:'APP_ORIGIN must be configured to enable checkout.'});
  let origin:string; try { const parsed=new URL(configuredOrigin); if(parsed.protocol!=='https:'||parsed.username||parsed.password) throw new Error(); origin=parsed.origin; } catch { return json(res,500,{error:'APP_ORIGIN must be a valid HTTPS origin.'}); }
  const {db}=firebase();
  await db.collection('kromavexPayments').doc(reference).set({uid:user.uid,plan,amount:PLANS[plan].amount,currency:'USD',status:'creating',idempotencyKey,createdAt:Date.now()});
  const result:any=await flwFetch('/orchestration/direct-charges',{method:'POST',headers:{'X-Trace-Id':traceId,'X-Idempotency-Key':idempotencyKey},body:JSON.stringify({amount:PLANS[plan].amount,currency:'USD',reference,redirect_url:`${origin}/?billing=return&reference=${reference}`,customer,payment_method:payment})});
  const charge=result.data;
  if(!charge?.id)return json(res,502,{error:'Flutterwave did not return a charge ID.'});
  await db.collection('kromavexPayments').doc(reference).set({chargeId:charge.id,status:charge.status||'pending'},{merge:true});
  return json(res,200,{reference,chargeId:charge.id,status:charge.status,nextAction:charge.next_action||null,redirectUrl:charge.next_action?.redirect_url?.url||null});
 }catch(e:any){return json(res,e.status||500,{error:e.message||'Could not start payment'});}
}
