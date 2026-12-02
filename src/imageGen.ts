// Bring-your-own-key image generation: provider adapters + a small failure-aware router.
// Everything runs in the browser; requests go straight to the provider the user configured.

export type ProviderId = 'openai' | 'gemini' | 'xai' | 'openrouter' | 'together' | 'custom';
export type Aspect = 'square' | 'landscape' | 'portrait';
export type Quality = 'draft' | 'balanced' | 'best';
export type ErrorKind = 'auth' | 'rate' | 'policy' | 'config' | 'transient' | 'cancelled';

export type Provider = { id: ProviderId; label: string; defaultModel: string; needsEndpoint?: boolean; keyUrl?: string };
export type ProviderConfig = { key: string; model: string; endpoint?: string };
export type Health = Partial<Record<ProviderId, { until: number; reason: string }>>;
export type GenRequest = { prompt: string; aspect: Aspect; quality: Quality };

// Default order is a neutral starting point, not a quality ranking. Users can edit models; model names change often.
export const PROVIDERS: Provider[] = [
  { id: 'openai', label: 'OpenAI', defaultModel: 'gpt-image-2', keyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'gemini', label: 'Google Gemini', defaultModel: 'gemini-2.5-flash-image', keyUrl: 'https://aistudio.google.com/apikey' },
  { id: 'openrouter', label: 'OpenRouter', defaultModel: 'black-forest-labs/flux.2-pro', keyUrl: 'https://openrouter.ai/keys' },
  { id: 'xai', label: 'xAI Grok', defaultModel: 'grok-imagine-image-2.0', keyUrl: 'https://console.x.ai' },
  { id: 'together', label: 'Together AI', defaultModel: 'black-forest-labs/FLUX.2-dev', keyUrl: 'https://api.together.ai/settings/api-keys' },
  { id: 'custom', label: 'Custom (OpenAI-compatible)', defaultModel: '', needsEndpoint: true },
];
export const providerLabel = (id: ProviderId) => PROVIDERS.find((p) => p.id === id)?.label ?? id;

export class GenError extends Error {
  kind: ErrorKind;
  status?: number;
  constructor(kind: ErrorKind, message: string, status?: number) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

const RATIO: Record<Aspect, string> = { square: '1:1', landscape: '3:2', portrait: '2:3' };
const OPENAI_SIZE: Record<Aspect, string> = { square: '1024x1024', landscape: '1536x1024', portrait: '1024x1536' };
const TOGETHER_SIZE: Record<Aspect, [number, number]> = { square: [1024, 1024], landscape: [1216, 832], portrait: [832, 1216] };
const QUALITY: Record<Quality, string> = { draft: 'low', balanced: 'medium', best: 'high' };

const POLICY_RE = /content[_ -]?policy|moderation|safety|blocked|prohibited|violat/i;

const classify = (status: number, body: unknown): GenError => {
  const err = (body as { error?: { message?: string; code?: string; type?: string } | string } | null)?.error;
  const message = (typeof err === 'string' ? err : err?.message) || `HTTP ${status}`;
  const tag = typeof err === 'object' && err ? `${err.code ?? ''} ${err.type ?? ''}` : '';
  if (POLICY_RE.test(tag) || (status === 400 && POLICY_RE.test(message))) return new GenError('policy', message, status);
  if (status === 401 || status === 403) return new GenError('auth', message, status);
  if (status === 402 || status === 429) return new GenError('rate', message, status);
  if (status >= 500 || status === 408) return new GenError('transient', message, status);
  return new GenError('config', message, status);
};

const doFetch = async (url: string, init: RequestInit): Promise<{ res: Response; json: any }> => {
  try {
    const res = await fetch(url, init);
    const json = await res.json().catch(() => null);
    return { res, json };
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new GenError('transient', 'Request timed out or was cancelled');
    throw new GenError('transient', 'Network request failed. The provider may block browser calls (CORS), or you are offline.');
  }
};

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(new Error('read failed'));
    r.readAsDataURL(b);
  });

// Shared parser for OpenAI-style bodies: { data: [{ b64_json | url }], output_format?, media_type? }
const parseImageData = async (json: any, signal: AbortSignal): Promise<string> => {
  const item = json?.data?.[0];
  if (item?.b64_json) return `data:${item.media_type || `image/${json?.output_format || 'png'}`};base64,${item.b64_json}`;
  if (item?.url) {
    try {
      const r = await fetch(item.url, { signal });
      if (!r.ok) throw new Error(String(r.status));
      return await blobToDataUrl(await r.blob());
    } catch {
      throw new GenError('transient', 'The provider returned an image link that the browser could not download (likely blocked by CORS).');
    }
  }
  throw new GenError('config', 'Provider returned no image data');
};

const bearer = (key: string) => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${key}` });

export const generateWith = async (id: ProviderId, cfg: ProviderConfig, req: GenRequest, signal: AbortSignal): Promise<string> => {
  const key = cfg.key.trim(), model = cfg.model.trim(), prompt = req.prompt;
  if (!key) throw new GenError('config', 'No API key');
  if (!model) throw new GenError('config', 'No model name');

  if (id === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const headers = { 'Content-Type': 'application/json', 'x-goog-api-key': key };
    const call = (withRatio: boolean) =>
      doFetch(url, {
        method: 'POST', signal, headers,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ['TEXT', 'IMAGE'], ...(withRatio ? { imageConfig: { aspectRatio: RATIO[req.aspect] } } : {}) },
        }),
      });
    let { res, json } = await call(true);
    if (res.status === 400 && /imageConfig|aspect/i.test(json?.error?.message || '')) ({ res, json } = await call(false));
    if (!res.ok) throw classify(res.status, json);
    const cand = json?.candidates?.[0];
    const parts: any[] = cand?.content?.parts || [];
    const part = parts.find((p) => p?.inlineData?.data || p?.inline_data?.data);
    const blob = part?.inlineData || part?.inline_data;
    if (blob?.data) return `data:${blob.mimeType || blob.mime_type || 'image/png'};base64,${blob.data}`;
    const blockReason = json?.promptFeedback?.blockReason, finish = cand?.finishReason;
    if (blockReason || /SAFETY|PROHIBITED|IMAGE_SAFETY/i.test(String(finish))) throw new GenError('policy', `Blocked by Gemini safety filters (${blockReason || finish})`);
    throw new GenError('config', `Gemini returned no image (${String(parts.find((p) => p?.text)?.text || finish || 'empty response').slice(0, 160)}). Check the model name supports image output.`);
  }

  let url: string, body: Record<string, unknown>;
  if (id === 'openai' || id === 'custom') {
    const base = id === 'openai' ? 'https://api.openai.com/v1' : (cfg.endpoint || '').trim().replace(/\/+$/, '');
    if (!/^https:\/\//i.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(base)) throw new GenError('config', 'Custom endpoint must start with https:// (or http://localhost)');
    url = `${base}/images/generations`;
    body = { model, prompt, n: 1, size: OPENAI_SIZE[req.aspect], ...(id === 'openai' ? { quality: QUALITY[req.quality] } : {}) };
  } else if (id === 'xai') {
    url = 'https://api.x.ai/v1/images/generations';
    body = { model, prompt, aspect_ratio: RATIO[req.aspect], quality: QUALITY[req.quality], response_format: 'b64_json' };
  } else if (id === 'openrouter') {
    url = 'https://openrouter.ai/api/v1/images';
    body = { model, prompt, aspect_ratio: RATIO[req.aspect], quality: QUALITY[req.quality], response_format: 'b64_json' };
  } else {
    const [width, height] = TOGETHER_SIZE[req.aspect];
    url = 'https://api.together.ai/v1/images/generations';
    body = { model, prompt, width, height, n: 1, response_format: 'base64' };
  }
  const { res, json } = await doFetch(url, { method: 'POST', signal, headers: bearer(key), body: JSON.stringify(body) });
  if (!res.ok) throw classify(res.status, json);
  return parseImageData(json, signal);
};

// ---- Smart routing -------------------------------------------------------------------------

// Cues that the prompt needs legible text rendered inside the image.
const TEXT_CUE = /["“”][^"“”]{2,}["“”]|\b(text|typography|lettering|logo|poster|signage?|headline|caption|slogan|title card|menu|label|quote|words?|reads?|saying|spelled)\b/i;
export const wantsLegibleText = (prompt: string) => TEXT_CUE.test(prompt);

const COOLDOWN_MS: Record<'auth' | 'rate' | 'transient' | 'config', number> = { auth: 30 * 60e3, rate: 2 * 60e3, transient: 60e3, config: 10 * 60e3 };

export type Ranked = { id: ProviderId; reason: string };

export const rankProviders = (configured: ProviderId[], prompt: string, health: Health, now: number, order: ProviderId[] = PROVIDERS.map((p) => p.id)): Ranked[] => {
  let list = order.filter((id) => configured.includes(id));
  const textual = wantsLegibleText(prompt);
  if (textual) {
    const front: ProviderId[] = list.filter((id) => id === 'openai' || id === 'gemini');
    list = [...front, ...list.filter((id) => !front.includes(id))];
  }
  const healthy = list.filter((id) => !(health[id] && health[id]!.until > now));
  const cooling = list.filter((id) => health[id] && health[id]!.until > now);
  const out: Ranked[] = [];
  healthy.forEach((id, i) => {
    const bits: string[] = [];
    if (i === 0) bits.push(textual && (id === 'openai' || id === 'gemini') ? 'prompt asks for legible text, so text-capable providers go first' : 'first in your priority order');
    else bits.push('fallback');
    out.push({ id, reason: bits.join('; ') });
  });
  cooling.forEach((id) => out.push({ id, reason: `retried last: recently failed (${health[id]!.reason})` }));
  return out;
};

export type Attempt = { provider: ProviderId; error: string; kind: ErrorKind };
export type RouteResult = { dataUrl: string; provider: ProviderId; model: string; attempts: Attempt[]; reason: string };

export const routeGenerate = async (o: {
  configs: Partial<Record<ProviderId, ProviderConfig>>;
  route: 'auto' | ProviderId;
  req: GenRequest;
  health: Health;
  order?: ProviderId[];
  signal?: AbortSignal;
  maxAttempts?: number;
  autoTimeoutMs?: number;
  singleTimeoutMs?: number;
  now?: () => number;
  onAttempt?: (id: ProviderId) => void;
}): Promise<RouteResult> => {
  const now = o.now ?? Date.now;
  const usable = (Object.keys(o.configs) as ProviderId[]).filter((id) => {
    const c = o.configs[id];
    return !!c && c.key.trim() && c.model.trim() && (id !== 'custom' || !!c.endpoint?.trim());
  });
  let plan: Ranked[];
  if (o.route === 'auto') plan = rankProviders(usable, o.req.prompt, o.health, now(), o.order).slice(0, o.maxAttempts ?? 4);
  else plan = usable.includes(o.route) ? [{ id: o.route, reason: 'chosen by you' }] : [];
  if (!plan.length) throw new GenError('config', o.route === 'auto' ? 'No provider is fully configured (key + model; custom also needs an endpoint).' : `${providerLabel(o.route as ProviderId)} is not fully configured.`);

  const attempts: Attempt[] = [];
  for (const step of plan) {
    if (o.signal?.aborted) throw new GenError('cancelled', 'Cancelled');
    o.onAttempt?.(step.id);
    const ctl = new AbortController();
    const onAbort = () => ctl.abort();
    o.signal?.addEventListener('abort', onAbort);
    const timer = setTimeout(() => ctl.abort(), o.route === 'auto' ? o.autoTimeoutMs ?? 90000 : o.singleTimeoutMs ?? 180000);
    try {
      const dataUrl = await generateWith(step.id, o.configs[step.id]!, o.req, ctl.signal);
      delete o.health[step.id];
      return { dataUrl, provider: step.id, model: o.configs[step.id]!.model, attempts, reason: step.reason };
    } catch (e) {
      if (o.signal?.aborted) throw new GenError('cancelled', 'Cancelled');
      const ge = e instanceof GenError ? e : new GenError('transient', String(e instanceof Error ? e.message : e));
      attempts.push({ provider: step.id, error: ge.message, kind: ge.kind });
      // Content-policy refusals are final: never shop the same prompt around other providers' filters.
      if (ge.kind === 'policy') throw Object.assign(new GenError('policy', `${providerLabel(step.id)} declined this prompt: ${ge.message}`), { attempts });
      if (ge.kind !== 'cancelled') o.health[step.id] = { until: now() + COOLDOWN_MS[ge.kind as 'auth' | 'rate' | 'transient' | 'config'], reason: ge.kind };
    } finally {
      clearTimeout(timer);
      o.signal?.removeEventListener('abort', onAbort);
    }
  }
  const summary = attempts.map((a) => `${providerLabel(a.provider)}: ${a.error}`).join(' | ');
  throw Object.assign(new GenError(attempts[attempts.length - 1].kind, summary), { attempts });
};
