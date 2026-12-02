import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

export const json = (res: VercelResponse, status: number, body: unknown) => res.status(status).setHeader('Cache-Control','no-store').json(body);
export const method = (req: VercelRequest, res: VercelResponse, allowed: string[]) => {
  if (!allowed.includes(req.method || '')) { res.setHeader('Allow', allowed.join(', ')); json(res,405,{error:'Method not allowed'}); return false; }
  return true;
};
export const readBody = (req: VercelRequest): any => typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
export const firebase = () => {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured');
    initializeApp({ credential: cert(JSON.parse(raw)) });
  }
  return { auth: getAuth(), db: getFirestore() };
};
export async function requireUser(req: VercelRequest) {
  const authHeader = req.headers.authorization;
  const token = (Array.isArray(authHeader) ? authHeader[0] : authHeader || '').replace(/^Bearer\s+/i,'');
  if (!token) throw Object.assign(new Error('Sign in required'), { status: 401 });
  const { auth } = firebase();
  return auth.verifyIdToken(token);
}
export async function flwToken() {
  const id = process.env.FLW_CLIENT_ID, secret = process.env.FLW_CLIENT_SECRET;
  if (!id || !secret) throw new Error('Flutterwave V4 client credentials are not configured');
  const form = new URLSearchParams({ client_id:id, client_secret:secret, grant_type:'client_credentials' });
  const r = await fetch('https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form});
  const data:any = await r.json().catch(()=>({}));
  if (!r.ok || !data.access_token) throw new Error(data.error_description || 'Flutterwave authentication failed');
  return data.access_token as string;
}
export const flwBase = () => process.env.FLW_ENV === 'sandbox' ? 'https://developersandbox-api.flutterwave.com' : 'https://api.flutterwave.com';
export async function flwFetch(path:string, init:RequestInit={}) {
  const token = await flwToken();
  const r = await fetch(`${flwBase()}${path}`,{...init,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',...(init.headers||{})}});
  const data:any = await r.json().catch(()=>({}));
  if (!r.ok) throw Object.assign(new Error(data.message || `Flutterwave request failed (${r.status})`),{status:r.status,details:data});
  return data;
}
export async function grantSubscription(uid:string, plan:'weekly'|'monthly'|'yearly', reference:string) {
  const { db } = firebase();
  const days = plan === 'weekly' ? 7 : plan === 'monthly' ? 30 : 365;
  const ref = db.collection('kromavexSubscriptions').doc(uid);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref); const now = Date.now();
    const previous = snap.exists ? Number(snap.data()?.expiresAt || 0) : 0;
    const start = Math.max(now, previous);
    tx.set(ref,{plan,startedAt:now,expiresAt:start+days*86400000,lastReference:reference,updatedAt:FieldValue.serverTimestamp()},{merge:true});
  });
}
