import type { VercelRequest, VercelResponse } from '@vercel/node';
import { json, method, requireUser, firebase } from '../../server/shared';
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(!method(req,res,['GET']))return;
 try{const user=await requireUser(req),{db}=firebase(),snap=await db.collection('kromavexSubscriptions').doc(user.uid).get(),data=snap.data();
  if(!data||Number(data.expiresAt)<=Date.now())return json(res,200,{active:false,plan:null,expiresAt:data?.expiresAt||null});
  return json(res,200,{active:true,plan:data.plan,expiresAt:data.expiresAt});
 }catch(e:any){return json(res,e.status||500,{error:e.message||'Could not read subscription'});}
}
