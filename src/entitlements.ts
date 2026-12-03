import { useCallback, useEffect, useRef, useState } from 'react';
import { apiAuthHeaders, auth, signInWithGoogle } from './apiAuth';

/** Server-enforced allowance for distinct premium items/tools. */
export const FREE_LIMIT = 5;
type Ent = { premium: boolean; plan?: string; expiresAt: number; keys: string[] };
export type Consume = 'free' | 'new' | false;
const empty: Ent = { premium: false, expiresAt: 0, keys: [] };

export function useEntitlements(onLimit: () => void) {
  const [ent, setEnt] = useState<Ent>(empty);
  const ref = useRef(ent); ref.current = ent;
  const pending = useRef(new Map<string, Promise<Consume>>());
  const save = useCallback((e: Ent) => { ref.current = e; setEnt(e); }, []);
  const isPro = (e: Ent) => e.premium && e.expiresAt > Date.now();

  const refresh = useCallback(async () => {
    if (!auth.currentUser || auth.currentUser.isAnonymous) { save(empty); return; }
    try {
      const headers = await apiAuthHeaders();
      const r = await fetch('/api/usage', { headers });
      if (!r.ok) throw new Error(`Usage check failed (${r.status})`);
      const d = await r.json();
      save({ premium: !!d.premium, plan: d.plan || undefined, expiresAt: Number(d.expiresAt) || 0, keys: Array.isArray(d.keys) ? d.keys.map(String) : [] });
    } catch { save(empty); }
  }, [save]);
  useEffect(() => {
    void refresh();
    const unsub = auth.onAuthStateChanged(() => { void refresh(); });
    return unsub;
  }, [refresh]);

  const consume = useCallback((key: string): Promise<Consume> => {
    const inflight = pending.current.get(key);
    if (inflight) return inflight;
    const p = (async (): Promise<Consume> => {
      try {
        if (!auth.currentUser || auth.currentUser.isAnonymous) await signInWithGoogle();
        const headers = await apiAuthHeaders();
        const r = await fetch('/api/usage', { method: 'POST', headers, body: JSON.stringify({ key }) });
        const d = await r.json().catch(() => ({}));
        if (r.status === 402) { save({ premium: false, expiresAt: 0, keys: Array.isArray(d.keys) ? d.keys : [] }); onLimit(); return false; }
        if (!r.ok) throw new Error(d.error || `Could not verify access (${r.status})`);
        const next: Ent = { premium: !!d.premium, plan: d.plan || undefined, expiresAt: Number(d.expiresAt) || 0, keys: Array.isArray(d.keys) ? d.keys : [] };
        save(next);
        return next.premium ? 'free' : 'new';
      } catch (error: any) {
        // Fail closed: never grant premium access from a local fallback ledger.
        onLimit();
        return false;
      }
    })().finally(() => pending.current.delete(key));
    pending.current.set(key, p);
    return p;
  }, [onLimit, save]);

  return {
    premium: isPro(ent), plan: ent.plan, expiresAt: ent.expiresAt, keys: ent.keys,
    used: Math.min(FREE_LIMIT, ent.keys.length), left: () => Math.max(0, FREE_LIMIT - ref.current.keys.length),
    remaining: Math.max(0, FREE_LIMIT - ent.keys.length),
    locked: (key: string) => !isPro(ent) && !ent.keys.includes(key), consume, refresh,
  };
}
