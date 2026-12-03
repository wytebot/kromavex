import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Download, X, Loader2, Package, Sparkles } from 'lucide-react';
import { filterRecipe } from './looks';

type Mode = 'long' | 'width' | 'height' | 'box' | 'percent' | 'fill';
type Fmt = 'original' | 'image/png' | 'image/jpeg' | 'image/webp';
type Item = { id: number; file: File; url: string; w: number; h: number; state: 'idle' | 'done' | 'error'; out?: string; bytes?: number };

const MAX_ITEMS = 300;
const MAX_SIDE = 16000;
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

// ---- Minimal store-only ZIP writer (no dependency, works offline) ----
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function makeZip(files: { name: string; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder();
  const parts: BlobPart[] = [];
  const central: BlobPart[] = [];
  const d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  let offset = 0, cdSize = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, size, true);
    lh.setUint32(22, size, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(lh.buffer, name, f.data as BlobPart);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, size, true); ch.setUint32(24, size, true); ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(ch.buffer, name);
    offset += 30 + name.length + size;
    cdSize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

const save = (blob: Blob, name: string) => {
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
};
const kb = (n: number) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

async function decode(file: File): Promise<ImageBitmap> {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { return await createImageBitmap(file); }
}

// Halve repeatedly while far larger than the target, then one smooth final pass: sharper than a single huge downscale.
function drawScaled(bmp: ImageBitmap, sx: number, sy: number, sw: number, sh: number, tw: number, th: number, flatten: boolean, filter = 'none', temperature = 0): HTMLCanvasElement {
  let src: CanvasImageSource = bmp, rx = sx, ry = sy, rw = sw, rh = sh;
  while (rw / 2 >= tw && rh / 2 >= th) {
    const c = document.createElement('canvas');
    c.width = Math.floor(rw / 2); c.height = Math.floor(rh / 2);
    const x = c.getContext('2d')!;
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, rx, ry, rw, rh, 0, 0, c.width, c.height);
    src = c; rx = 0; ry = 0; rw = c.width; rh = c.height;
  }
  const out = document.createElement('canvas');
  out.width = tw; out.height = th;
  const ctx = out.getContext('2d')!;
  if (flatten) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, tw, th); }
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = filter;
  ctx.drawImage(src, rx, ry, rw, rh, 0, 0, tw, th);
  ctx.filter = 'none';
  if (temperature) { ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = temperature > 0 ? `rgba(255,145,55,${Math.min(.35,temperature/300)})` : `rgba(65,130,255,${Math.min(.35,-temperature/300)})`; ctx.fillRect(0,0,tw,th); ctx.globalCompositeOperation = 'source-over'; }
  return out;
}

export default function BatchPanel() {
  const [items, setItems] = useState<Item[]>([]);
  const [mode, setMode] = useState<Mode>('long');
  const [long, setLong] = useState('1600');
  const [bw, setBw] = useState('1080');
  const [bh, setBh] = useState('1080');
  const [pct, setPct] = useState('50');
  const [noUp, setNoUp] = useState(true);
  const [fmt, setFmt] = useState<Fmt>('original');
  const [quality, setQuality] = useState(88);
  const [batchFilter, setBatchFilter] = useState('Original');
  const [batchExposure, setBatchExposure] = useState(0);
  const [batchSaturation, setBatchSaturation] = useState(0);
  const [batchTemperature, setBatchTemperature] = useState(0);
  const [suffix, setSuffix] = useState('-{w}x{h}');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cancel = useRef(false);
  const idRef = useRef(1);
  const urls = useRef<string[]>([]);

  useEffect(() => () => { urls.current.forEach(URL.revokeObjectURL); }, []);

  const clearItems = () => { items.forEach(i => { if (i.url) URL.revokeObjectURL(i.url); }); urls.current = []; setItems([]); };

  const addFiles = async (list: FileList | File[]) => {
    const imgs = Array.from(list).filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) { setMsg('No images found in that selection.'); return; }
    const room = MAX_ITEMS - items.length;
    const take = imgs.slice(0, Math.max(0, room));
    const added: Item[] = [];
    for (const file of take) {
      try {
        const b = await decode(file);
        const url = URL.createObjectURL(file);
        urls.current.push(url);
        added.push({ id: idRef.current++, file, url, w: b.width, h: b.height, state: 'idle' });
        b.close();
      } catch { /* skip unreadable files */ }
    }
    setItems((p) => [...p, ...added]);
    const skipped = imgs.length - added.length;
    setMsg(skipped > 0 ? `${skipped} file${skipped > 1 ? 's' : ''} skipped (unreadable or over the ${MAX_ITEMS} limit).` : '');
  };

  const target = (w: number, h: number): { tw: number; th: number; crop: boolean } => {
    const L = Number(long), W = Number(bw), H = Number(bh), P = Number(pct);
    let s = 1, tw = w, th = h, crop = false;
    if (mode === 'fill') {
      tw = Math.min(MAX_SIDE, Math.max(1, Math.round(W) || w)); th = Math.min(MAX_SIDE, Math.max(1, Math.round(H) || h));
      return { tw, th, crop: true };
    }
    if (mode === 'long') s = (L || Math.max(w, h)) / Math.max(w, h);
    else if (mode === 'width') s = (W || w) / w;
    else if (mode === 'height') s = (H || h) / h;
    else if (mode === 'box') s = Math.min((W || w) / w, (H || h) / h);
    else s = (P || 100) / 100;
    if (noUp && s > 1) s = 1;
    tw = Math.min(MAX_SIDE, Math.max(1, Math.round(w * s))); th = Math.min(MAX_SIDE, Math.max(1, Math.round(h * s)));
    return { tw, th, crop };
  };

  const outType = (f: File): string => {
    if (fmt !== 'original') return fmt;
    return EXT[f.type] ? f.type : 'image/png';
  };

  const run = async (kind: 'zip' | 'files') => {
    if (!items.length || progress) return;
    cancel.current = false; setMsg('');
    setItems((p) => p.map((i) => ({ ...i, state: 'idle', out: undefined, bytes: undefined })));
    setProgress({ done: 0, total: items.length });
    const used = new Set<string>();
    const out: { name: string; data: Uint8Array }[] = [];
    let total = 0, failed = 0;
    for (let n = 0; n < items.length; n++) {
      if (cancel.current) break;
      const it = items[n];
      try {
        const type = outType(it.file);
        const { tw, th, crop } = target(it.w, it.h);
        if (tw * th > 100_000_000) throw new Error('Output exceeds the 100 megapixel safety limit.');
        const bmp = await decode(it.file);
        let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
        if (crop) {
          const k = Math.max(tw / sw, th / sh);
          const cw = tw / k, ch = th / k;
          sx = (sw - cw) / 2; sy = (sh - ch) / 2; sw = cw; sh = ch;
        }
        const recipe = filterRecipe(batchFilter);
        const css = `brightness(${Math.max(1, (recipe.brightness ?? 100) + batchExposure)}%) contrast(${recipe.contrast ?? 100}%) saturate(${Math.max(0, (recipe.saturation ?? 100) + batchSaturation)}%)`;
        const canvas = drawScaled(bmp, sx, sy, sw, sh, tw, th, type === 'image/jpeg', css, (recipe.temperature ?? 0) + batchTemperature);
        bmp.close();
        const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, type, quality / 100));
        canvas.width = 0; canvas.height = 0;
        if (!blob) throw new Error('encode');
        const base = it.file.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_') || 'image';
        const tail = suffix.replace(/\{w\}/g, String(tw)).replace(/\{h\}/g, String(th)).replace(/[\\/:*?"<>|]+/g, '_');
        let name = `${base}${tail}.${EXT[type]}`, k2 = 2;
        while (used.has(name.toLowerCase())) name = `${base}${tail}-${k2++}.${EXT[type]}`;
        used.add(name.toLowerCase());
        total += blob.size;
        if (kind === 'files') { save(blob, name); await new Promise((r) => setTimeout(r, 250)); }
        else if (total > 256 * 1024 * 1024) { cancel.current = true; out.length = 0; setMsg('ZIP would exceed the 256 MB safe limit. Export fewer photos or use smaller dimensions.'); }
        else out.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
        setItems((p) => p.map((i) => (i.id === it.id ? { ...i, state: 'done', out: `${tw}×${th}`, bytes: blob.size } : i)));
      } catch {
        failed++;
        setItems((p) => p.map((i) => (i.id === it.id ? { ...i, state: 'error' } : i)));
      }
      setProgress({ done: n + 1, total: items.length });
      await new Promise((r) => setTimeout(r, 0));
    }
    if (kind === 'zip' && out.length && !cancel.current) {
      if (total > 256 * 1024 * 1024) setMsg('That batch is too large for one ZIP. Try fewer photos or a smaller size.');
      else save(makeZip(out), `kromavex-batch-${out.length}-photos.zip`);
    }
    setMsg(total > 256 * 1024 * 1024 ? 'ZIP would exceed the 256 MB safe limit. Export fewer photos or use smaller dimensions.' : cancel.current ? 'Stopped.' : failed ? `Done with ${failed} failed. Total ${kb(total)}.` : `Done. ${items.length} photo${items.length > 1 ? 's' : ''}, ${kb(total)} total.`);
    setProgress(null);
  };

  const busy = !!progress;
  const pctDone = progress ? Math.round((progress.done / progress.total) * 100) : 0;
  const chips: [Mode, string][] = [['long', 'Longest edge'], ['width', 'Width'], ['height', 'Height'], ['box', 'Fit in box'], ['fill', 'Crop to fill'], ['percent', 'Percent']];

  return (
    <div className={'panel batch' + (over ? ' over' : '')}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files); }}>
      {items.length > 0 && <button className="secondary wide" disabled={busy || items.length>=MAX_ITEMS} onClick={() => fileRef.current?.click()}><ImagePlus size={16} /> Add photos</button>}
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }} />

      {!items.length ? (
        <button className="empty-add" onClick={() => fileRef.current?.click()}><ImagePlus size={22} /><span>Add photos</span></button>
      ) : (
        <>
          <div className="batch-bar"><b>{items.length} photo{items.length > 1 ? 's' : ''}</b><button disabled={busy} onClick={clearItems}>Clear all</button></div>
          <div className="batch-list">
            {items.map((i) => (
              <div className={'batch-item ' + i.state} key={i.id}>
                <img src={i.url} alt="" loading="lazy" />
                <div><b title={i.file.name}>{i.file.name}</b>
                  <small>{i.w}×{i.h}{i.out ? ` → ${i.out} · ${kb(i.bytes || 0)}` : (() => { const t = target(i.w, i.h); return ` → ${t.tw}×${t.th}`; })()}{i.state === 'error' ? ' · failed' : ''}</small></div>
                <button aria-label="Remove" disabled={busy} onClick={() => { URL.revokeObjectURL(i.url); urls.current = urls.current.filter(u => u !== i.url); setItems((p) => p.filter((x) => x.id !== i.id)); }}><X size={15} /></button>
              </div>
            ))}
          </div>
        </>
      )}

      <section className="batch-edit"><div className="batch-edit-head"><Sparkles size={16}/><b>Apply edits to every photo</b></div><label>Filter preset<select value={batchFilter} disabled={busy} onChange={e=>setBatchFilter(e.target.value)}>{['Original','Cinematic','Warm Glow','Golden Hour','Cool Blue','Vivid','Matte','B&W','Vintage','Noir','Pastel','Teal & Orange','Film Classic','Dreamy'].map(v=><option key={v}>{v}</option>)}</select></label><div className="batch-sliders"><label>Exposure <input type="range" min={-60} max={60} value={batchExposure} disabled={busy} onChange={e=>setBatchExposure(+e.target.value)}/><small>{batchExposure}</small></label><label>Saturation <input type="range" min={-100} max={100} value={batchSaturation} disabled={busy} onChange={e=>setBatchSaturation(+e.target.value)}/><small>{batchSaturation}</small></label><label>Temperature <input type="range" min={-100} max={100} value={batchTemperature} disabled={busy} onChange={e=>setBatchTemperature(+e.target.value)}/><small>{batchTemperature}</small></label></div></section>
      <div className="chips">{chips.map(([m, label]) => <button key={m} className={mode === m ? 'chosen' : ''} disabled={busy} onClick={() => setMode(m)}>{label}</button>)}</div>
      <div className="converter-dimensions">
        {mode === 'long' && <label>Longest edge (px)<input type="number" min="1" max={MAX_SIDE} value={long} onChange={(e) => setLong(e.target.value)} /></label>}
        {mode === 'width' && <label>Width (px)<input type="number" min="1" max={MAX_SIDE} value={bw} onChange={(e) => setBw(e.target.value)} /></label>}
        {mode === 'height' && <label>Height (px)<input type="number" min="1" max={MAX_SIDE} value={bh} onChange={(e) => setBh(e.target.value)} /></label>}
        {(mode === 'box' || mode === 'fill') && <><label>Width (px)<input type="number" min="1" max={MAX_SIDE} value={bw} onChange={(e) => setBw(e.target.value)} /></label><label>Height (px)<input type="number" min="1" max={MAX_SIDE} value={bh} onChange={(e) => setBh(e.target.value)} /></label></>}
        {mode === 'percent' && <label>Scale (%)<input type="number" min="1" max="400" value={pct} onChange={(e) => setPct(e.target.value)} /></label>}
      </div>
      {mode !== 'fill' && <label className="check-row"><input type="checkbox" checked={noUp} onChange={(e) => setNoUp(e.target.checked)} /> Never enlarge small photos</label>}

      <div className="converter-dimensions">
        <label>Format<select value={fmt} disabled={busy} onChange={(e) => setFmt(e.target.value as Fmt)}>
          <option value="original">Keep original</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option><option value="image/png">PNG</option></select></label>
        <label>File name ending<input value={suffix} disabled={busy} onChange={(e) => setSuffix(e.target.value)} placeholder="-{w}x{h}" /></label>
      </div>
      {fmt !== 'image/png' && <label className="range-row"><span>Quality</span><b>{quality}</b><input type="range" min="40" max="100" value={quality} onChange={(e) => setQuality(Number(e.target.value))} /></label>}

      {busy && <div className="batch-progress"><div style={{ width: pctDone + '%' }} /></div>}
      <div className="batch-actions">
        {busy ? <button className="secondary wide" onClick={() => { cancel.current = true; }}><Loader2 size={16} className="spin" /> Stop ({progress!.done}/{progress!.total})</button> : <>
          <button className="primary wide" disabled={!items.length} onClick={() => void run('zip')}><Package size={16} /> Export as ZIP</button>
          <button className="secondary wide" disabled={!items.length} onClick={() => void run('files')}><Download size={16} /> Save separately</button></>}
      </div>
      {msg && <p className="hint" role="status">{msg}</p>}
    </div>
  );
}
