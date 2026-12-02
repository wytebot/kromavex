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
  if(payment?.type!=='card'||!payment?.card?.nonce||!payment?.card?.encrypted_card_number||!payment?.card?.encrypted_expiry_month||!payment?.card?.encrypted_expiry_year||!payment?.card?.encrypted_cvv)return json(res,400,{error:'Only Flutterwave-encrypted card fields are accepted. Never send raw card details.'});
  const reference=refId(), host=Array.isArray(req.headers.host)?req.headers.host[0]:req.headers.host, origin=process.env.APP_ORIGIN||`https://${host}`;
  const {db}=firebase();
  await db.collection('kromavexPayments').doc(reference).set({uid:user.uid,plan,amount:PLANS[plan].amount,currency:'USD',status:'creating',createdAt:Date.now()});
  const result:any=await flwFetch('/orchestration/direct-charges',{method:'POST',headers:{'X-Trace-Id':crypto.randomUUID(),'X-Idempotency-Key':crypto.randomUUID()},body:JSON.stringify({amount:PLANS[plan].amount,currency:'USD',reference,redirect_url:`${origin}/?billing=return&reference=${reference}`,customer,payment_method:payment})});
  const charge=result.data;
  if(!charge?.id)return json(res,502,{error:'Flutterwave did not return a charge ID.'});
  await db.collection('kromavexPayments').doc(reference).set({chargeId:charge.id,status:charge.status||'pending'},{merge:true});
  return json(res,200,{reference,chargeId:charge.id,status:charge.status,nextAction:charge.next_action||null,redirectUrl:charge.next_action?.redirect_url?.url||null});
 }catch(e:any){return json(res,e.status||500,{error:e.message||'Could not start payment'});}
}
