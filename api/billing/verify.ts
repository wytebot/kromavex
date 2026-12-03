import type { VercelRequest, VercelResponse } from '@vercel/node';
import { json, method, readBody, requireUser, flwFetch, firebase, grantSubscriptionOnce } from '../../server/shared';
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(!method(req,res,['POST']))return;
 try{
  const user=await requireUser(req),reference=String(readBody(req).reference||'');
  if(!reference)return json(res,400,{error:'Payment reference is required.'});
  const {db}=firebase(),ref=db.collection('kromavexPayments').doc(reference),snap=await ref.get();
  if(!snap.exists||snap.data()?.uid!==user.uid)return json(res,404,{error:'Payment not found.'});
  const p=snap.data()!;
  if(!p.chargeId)return json(res,409,{error:'Payment charge has not been created yet.'});
  if(p.subscriptionGranted===true){const sub=await db.collection('kromavexSubscriptions').doc(user.uid).get();return json(res,200,{status:'succeeded',subscription:sub.data()});}
  const result:any=await flwFetch(`/charges/${encodeURIComponent(p.chargeId)}`,{method:'GET',headers:{'X-Trace-Id':crypto.randomUUID().replace(/-/g,'')}});
  const charge=result.data||{};
  const amount=Number(charge.amount),currency=String(charge.currency||'').toUpperCase(),status=String(charge.status||'').toLowerCase();
  if(status==='succeeded'&&currency==='USD'&&Number.isFinite(amount)&&Math.round(amount*100)===Math.round(Number(p.amount)*100)&&String(charge.reference)===reference&&String(charge.id)===String(p.chargeId)){
   await ref.set({status:'succeeded',verifiedAt:Date.now()},{merge:true});
   await grantSubscriptionOnce(user.uid,p.plan,reference);
   const sub=await db.collection('kromavexSubscriptions').doc(user.uid).get();
   return json(res,200,{status:'succeeded',subscription:sub.data()});
  }
  await ref.set({status:status||'pending'},{merge:true});
  return json(res,200,{status:status||'pending',message:'Payment is not yet verified as successful.'});
 }catch(e:any){return json(res,e.status||500,{error:e.message||'Verification failed'});}
}
