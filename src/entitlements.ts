import { useCallback, useEffect, useRef, useState } from 'react';
import { apiAuthHeaders } from './apiAuth';

/** Free users get this many uses of paid things (premium filters/effects/stickers/tools and watermark-free exports). */
export const FREE_LIMIT = 5;
const LS = 'kv-ent-v1';

type Ent = { premium: boolean; plan?: string; expiresAt: number; keys: string[] };
export type Consume = 'free' | 'new' | false;

const load = (): Ent => {
  try {
    const o = JSON.parse(localStorage.getItem(LS) || '');
    if (o && Array.isArray(o.keys)) return { premium: !!o.premium, plan: o.plan, expiresAt: Number(o.expiresAt) || 0, keys: o.keys.map(String) };
  } catch { /* first run */ }
  return { premium: false, expiresAt: 0, keys: [] };
};

/**
 * Entitlements: the server (api/usage.ts) is the source of truth for the Pro subscription and the free-use ledger.
 * The last known state is cached on the device so Pro keeps working offline until its expiry date.
 * Each distinct paid item/tool/export counts once; using the same item again is free.
 */
export function useEntitlements(onLimit: () => void) {
  const [ent, setEnt] = useState<Ent>(load);
  const ref = useRef(ent);
  ref.current = ent;
  const pending = useRef(new Map<string, Promise<Consume>>());

  const save = useCallback((e: Ent) => {
    ref.current = e;
    setEnt(e);
    try { localStorage.setItem(LS, JSON.stringify(e)); } catch { /* storage full or blocked */ }
  }, []);
  const isPro = (e: Ent) => e.premium && e.expiresAt > Date.now();
  const union = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));

  const refresh = useCallback(async () => {
    try {
      const headers = await apiAuthHeaders();
      const r = await fetch('/api/usage', { headers });
      if (!r.ok) return;
      const d = await r.json();
      save({ premium: !!d.premium, plan: d.plan || undefined, expiresAt: Number(d.expiresAt) || 0, keys: union(ref.current.keys, d.keys || []) });
    } catch { /* offline: keep the cached state */ }
  }, [save]);
  useEffect(() => { void refresh(); }, [refresh]);

  const consume = useCallback((key: string): Promise<Consume> => {
    const cur = ref.current;
    if (isPro(cur) || cur.keys.includes(key)) return Promise.resolve('free');
    if (cur.keys.length >= FREE_LIMIT) { onLimit(); return Promise.resolve(false); }
    const inflight = pending.current.get(key);
    if (inflight) return inflight;
    const p = (async (): Promise<Consume> => {
      try {
        const headers = await apiAuthHeaders();
        const r = await fetch('/api/usage', { method: 'POST', headers, body: JSON.stringify({ key }) });
        const d = await r.json().catch(() => ({}));
        if (r.status === 402) { save({ ...ref.current, keys: union(ref.current.keys, d.keys || []) }); onLimit(); return false; }
        if (r.ok) {
          save({ premium: !!d.premium, plan: d.plan || undefined, expiresAt: Number(d.expiresAt) || 0, keys: union(ref.current.keys, [...(d.keys || []), key]) });
          return d.premium ? 'free' : 'new';
        }
      } catch { /* offline or backend not configured: fall back to the on-device ledger */ }
      save({ ...ref.current, keys: union(ref.current.keys, [key]) });
      return 'new';
    })().finally(() => { pending.current.delete(key); });
    pending.current.set(key, p);
    return p;
  }, [onLimit, save]);

  return {
    premium: isPro(ent),
    plan: ent.plan,
    expiresAt: ent.expiresAt,
    keys: ent.keys,
    used: Math.min(FREE_LIMIT, ent.keys.length),
    left: () => Math.max(0, FREE_LIMIT - ref.current.keys.length),
    remaining: Math.max(0, FREE_LIMIT - ent.keys.length),
    locked: (key: string) => !isPro(ent) && !ent.keys.includes(key),
    consume,
    refresh,
  };
}
