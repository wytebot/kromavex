import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

export const json = (res: VercelResponse, status: number, body: unknown) => res.status(status).setHeader('Cache-Control','no-store').json(body);
export const method = (req: VercelRequest, res: VercelResponse, allowed: string[]) => {
  if (!allowed.includes(req.method || '')) { res.setHeader('Allow', allowed.join(', ')); json(res,405,{error:'Method not allowed'}); return false; }
  return true;
};
export const readBody = (req: VercelRequest): any => { if (typeof req.body !== 'string') return req.body || {}; try { return JSON.parse(req.body || '{}'); } catch { throw Object.assign(new Error('Invalid JSON request body.'), { status: 400 }); } };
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
  const decoded = await auth.verifyIdToken(token, true);
  if (decoded.firebase?.sign_in_provider !== 'google.com') throw Object.assign(new Error('Google sign-in is required.'), { status: 403 });
  return decoded;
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
export const flwBase = () => { const env=process.env.FLW_ENV; if(env==='sandbox') return 'https://developersandbox-api.flutterwave.com'; if(env==='live') return 'https://api.flutterwave.com'; throw new Error('FLW_ENV must be explicitly set to sandbox or live'); };
export async function flwFetch(path:string, init:RequestInit={}) {
  const token = await flwToken();
  const r = await fetch(`${flwBase()}${path}`,{...init,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',...(init.headers||{})}});
  const data:any = await r.json().catch(()=>({}));
  if (!r.ok) throw Object.assign(new Error(data.message || `Flutterwave request failed (${r.status})`),{status:r.status,details:data});
  return data;
}
export async function grantSubscriptionOnce(uid:string, plan:'weekly'|'monthly'|'yearly', reference:string) {
  const { db } = firebase();
  const days = plan === 'weekly' ? 7 : plan === 'monthly' ? 30 : 365;
  const paymentRef = db.collection('kromavexPayments').doc(reference);
  const subscriptionRef = db.collection('kromavexSubscriptions').doc(uid);
  return db.runTransaction(async tx => {
    const paymentSnap = await tx.get(paymentRef);
    if (!paymentSnap.exists || paymentSnap.data()?.uid !== uid) throw Object.assign(new Error('Payment not found.'), { status: 404 });
    const payment = paymentSnap.data()!;
    if (payment.subscriptionGranted === true) {
      const existing = await tx.get(subscriptionRef);
      return existing.data() || null;
    }
    if (payment.status !== 'succeeded' || payment.plan !== plan) throw Object.assign(new Error('Payment is not eligible for subscription activation.'), { status: 409 });
    const snap = await tx.get(subscriptionRef);
    const now = Date.now();
    const previous = snap.exists ? Number(snap.data()?.expiresAt || 0) : 0;
    const start = Math.max(now, previous);
    const subscription = { plan, startedAt: now, expiresAt: start + days * 86400000, lastReference: reference, updatedAt: FieldValue.serverTimestamp() };
    tx.set(subscriptionRef, subscription, { merge: true });
    tx.set(paymentRef, { subscriptionGranted: true, grantedAt: now }, { merge: true });
    return subscription;
  });
}
