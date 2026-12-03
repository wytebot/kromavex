import type { VercelRequest, VercelResponse } from '@vercel/node';
import { json, method, readBody, requireUser, flwFetch, firebase } from '../../server/shared';
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(!method(req,res,['POST']))return;
 try{
  const user=await requireUser(req),b=readBody(req),reference=String(b.reference||''),type=String(b.type||'');
  if(!reference||!['otp','pin'].includes(type))return json(res,400,{error:'Reference and OTP/PIN authorization type are required.'});
  const {db}=firebase(),ref=db.collection('kromavexPayments').doc(reference),snap=await ref.get();
  if(!snap.exists||snap.data()?.uid!==user.uid)return json(res,404,{error:'Payment not found.'});
  const chargeId=snap.data()?.chargeId;
  if(!chargeId)return json(res,409,{error:'Payment charge has not been created yet.'});
  if(snap.data()?.subscriptionGranted===true)return json(res,409,{error:'This payment has already been completed.'});
  let authorization:any;
  if(type==='otp'){
   const code=String(b.code||'');if(!/^\d{4,8}$/.test(code))return json(res,400,{error:'Enter the bank OTP (4–8 digits).'});
   authorization={type:'otp',otp:{code}};
  }else{
   const nonce=String(b.nonce||''),encryptedPin=String(b.encrypted_pin||'');
   if(!nonce||!encryptedPin)return json(res,400,{error:'PIN must be encrypted by Flutterwave before submission.'});
   authorization={type:'pin',pin:{nonce,encrypted_pin:encryptedPin}};
  }
  const result:any=await flwFetch(`/charges/${encodeURIComponent(chargeId)}`,{method:'PUT',headers:{'X-Trace-Id':crypto.randomUUID().replace(/-/g,''),'X-Idempotency-Key':crypto.randomUUID().replace(/-/g,'')},body:JSON.stringify({authorization})});
  const charge=result.data||{};await ref.set({status:charge.status||'pending',nextAction:charge.next_action||null},{merge:true});
  return json(res,200,{status:charge.status||'pending',nextAction:charge.next_action||null});
 }catch(e:any){return json(res,e.status||500,{error:e.message||'Authorization failed'});}
}
