import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FieldValue } from 'firebase-admin/firestore';
import { json, method, readBody, requireUser, firebase } from '../server/shared';

// Free allowance: this many distinct paid things (premium items, tools, watermark-free exports) per account.
const LIMIT = 5;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!method(req, res, ['GET', 'POST'])) return;
  try {
    const user = await requireUser(req);
    const { db } = firebase();
    const subSnap = await db.collection('kromavexSubscriptions').doc(user.uid).get();
    const sub: any = subSnap.data();
    const premium = !!sub && Number(sub.expiresAt) > Date.now();
    const status = { premium, plan: premium ? sub.plan : null, expiresAt: premium ? Number(sub.expiresAt) : 0, limit: LIMIT };
    const ref = db.collection('kromavexUsage').doc(user.uid);

    if (req.method === 'GET') {
      const keys: string[] = (await ref.get()).data()?.keys || [];
      return json(res, 200, { ...status, keys });
    }

    const key = String(readBody(req).key || '').slice(0, 80);
    if (!key) return json(res, 400, { error: 'Missing key' });
    if (premium) return json(res, 200, { ...status, keys: [] });

    const out = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const keys: string[] = snap.data()?.keys || [];
      if (keys.includes(key)) return { ok: true, keys };
      if (keys.length >= LIMIT) return { ok: false, keys };
      const next = [...keys, key];
      tx.set(ref, { keys: next, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return { ok: true, keys: next };
    });
    return json(res, out.ok ? 200 : 402, { ...status, keys: out.keys, ...(out.ok ? {} : { error: 'Free uses finished' }) });
  } catch (e: any) {
    return json(res, e.status || 500, { error: e.message || 'Could not read usage' });
  }
}
