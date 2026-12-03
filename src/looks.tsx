import React, { useState } from 'react';

/* ---------- Real photographic library samples ----------
   Bundled user-supplied photographs are used for filter, effect and template cards.
   They cover landscapes, food, interiors and animal portraits and work offline. */
const PHOTO_SAMPLES: { src: string; name: string }[] = [
  { src: '/library-samples/portrait-01.webp', name: 'Portrait 01' },
  { src: '/library-samples/portrait-02.webp', name: 'Portrait 02' },
  { src: '/library-samples/portrait-03.webp', name: 'Portrait 03' },
  { src: '/library-samples/portrait-04.webp', name: 'Portrait 04' },
  { src: '/library-samples/cat.webp', name: 'Cat portrait' },
  { src: '/library-samples/portrait-05.webp', name: 'Portrait 05' },
  { src: '/library-samples/portrait-06.webp', name: 'Portrait 06' },
  { src: '/library-samples/portrait-07.webp', name: 'Portrait 07' },
  { src: '/library-samples/cafe.webp', name: 'Cafe interior' },
  { src: '/library-samples/portrait-08.webp', name: 'Portrait 08' },
  { src: '/library-samples/portrait-09.webp', name: 'Portrait 09' },
  { src: '/library-samples/portrait-10.webp', name: 'Portrait 10' },
  { src: '/library-samples/beach.webp', name: 'Tropical beach' },
  { src: '/library-samples/portrait-11.webp', name: 'Portrait 11' },
  { src: '/library-samples/portrait-12.webp', name: 'Portrait 12' },
  { src: '/library-samples/portrait-13.webp', name: 'Portrait 13' },
  { src: '/library-samples/mountain.webp', name: 'Mountain landscape' },
  { src: '/library-samples/portrait-14.webp', name: 'Portrait 14' },
  { src: '/library-samples/portrait-15.webp', name: 'Portrait 15' },
  { src: '/library-samples/portrait-16.webp', name: 'Portrait 16' },
  { src: '/library-samples/burger.webp', name: 'Food photography' },
  { src: '/library-samples/portrait-17.webp', name: 'Portrait 17' },
];
const wrap = (k: number) => ((k % PHOTO_SAMPLES.length) + PHOTO_SAMPLES.length) % PHOTO_SAMPLES.length;
export const samplePhotoName = (k: number) => PHOTO_SAMPLES[wrap(k)].name;
const photoUrl = (k: number) => PHOTO_SAMPLES[wrap(k)].src;
export const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

export function Photo({ k, filter, children, className = '' }: { k: number; filter?: string; children?: React.ReactNode; className?: string }) {
  return (
    <span className={'smp ' + className} data-sample-photo={samplePhotoName(k)}>
      <span className="smp-in" style={{ backgroundImage: 'none', filter }}>
        <img src={photoUrl(k)} alt={samplePhotoName(k)} loading="lazy" draggable={false} />
      </span>
      {children}
    </span>
  );
}

/* ---------- Filters ---------- */
export type Recipe = { brightness?: number; contrast?: number; saturation?: number; temperature?: number; tint?: number; blur?: number; vignette?: number; exposure?: number };
const NEUTRAL: Recipe = { brightness: 100, contrast: 100, saturation: 100, temperature: 0, tint: 0 };
const FILTER_MAP: Record<string, Recipe> = {
  'Original': {}, 'Warm Glow': { brightness: 104, contrast: 103, saturation: 112, temperature: 18 },
  'Sunset': { brightness: 103, contrast: 108, saturation: 120, temperature: 25 }, 'Cool Blue': { brightness: 101, contrast: 106, saturation: 88, temperature: -24 },
  'Fresh': { brightness: 105, contrast: 105, saturation: 118 }, 'Pastel': { brightness: 108, contrast: 90, saturation: 82 },
  'Film Classic': { contrast: 92, saturation: 82 }, 'Moody Dark': { brightness: 86, contrast: 118, saturation: 75 },
  'B&W': { saturation: 0, contrast: 112 }, 'Cinematic': { contrast: 120, saturation: 85, temperature: 8 },
  'Sepia': { saturation: 45, temperature: 35, contrast: 95 }, 'Vivid': { saturation: 145, contrast: 112 },
  'Matte': { contrast: 85, brightness: 106, saturation: 88 }, 'Noir': { saturation: 0, contrast: 145, brightness: 92 },
  'Golden Hour': { temperature: 32, saturation: 120, brightness: 105 },
};
export const filterRecipe = (name: string): Recipe => {
  let m = FILTER_MAP[name];
  if (!m) {
    const n = name.toLowerCase();
    m = {
      brightness: /glow|gold|honey|sun|apricot|cream|warm|amber/.test(n) ? 106 : /noir|night|deep|dark|graphite/.test(n) ? 94 : 102,
      contrast: /chrome|steel|cinema|noir|dramatic/.test(n) ? 122 : /pastel|linen|cream|mist|soft/.test(n) ? 92 : 106,
      saturation: /mono|noir|ash|graphite/.test(n) ? 0 : /candy|electric|punch|vivid|neon/.test(n) ? 132 : /muted|matte|dust|film|fade/.test(n) ? 82 : 105,
      temperature: /warm|gold|honey|amber|cocoa|copper|sun|terracotta|mocha/.test(n) ? 22 : /blue|arctic|ocean|glacier|cool|steel|indigo/.test(n) ? -20 : 0,
      tint: /rose|pink|peony|sakura|violet|lavender/.test(n) ? 12 : /olive|emerald|mint|jade/.test(n) ? -8 : 0,
    };
  }
  return { ...NEUTRAL, ...m };
};
export const recipeCss = (r: Recipe) =>
  `brightness(${(r.brightness ?? 100) + (r.exposure ?? 0) * .7}%) contrast(${r.contrast ?? 100}%) saturate(${r.saturation ?? 100}%)${r.blur ? ` blur(${r.blur}px)` : ''}`;

export function ToneOverlay({ r }: { r: Recipe }) {
  const t = r.temperature || 0, n = r.tint || 0;
  return (
    <>
      {t !== 0 && <i className="ov" style={{ background: t > 0 ? `rgba(255,140,40,${Math.min(.55, t / 55)})` : `rgba(50,120,255,${Math.min(.55, -t / 55)})`, mixBlendMode: 'overlay' }} />}
      {n !== 0 && <i className="ov" style={{ background: n > 0 ? `rgba(255,70,190,${Math.min(.4, n / 40)})` : `rgba(60,200,120,${Math.min(.4, -n / 40)})`, mixBlendMode: 'overlay' }} />}
    </>
  );
}

export function FilterSample({ name, k }: { name: string; k: number }) {
  const r = filterRecipe(name);
  return <Photo k={k} filter={recipeCss(r)}><ToneOverlay r={r} /></Photo>;
}

/* ---------- Effects ---------- */
const EFFECT_PRESETS: Record<string, Recipe> = {
  'Soft Blur': { blur: 3 }, 'Vignette': { vignette: 55 }, 'Duo Tone': { saturation: 0, contrast: 125, temperature: 18 },
  'Dreamy': { blur: 1, brightness: 108, saturation: 115 }, 'Vintage': { temperature: 24, contrast: 88, saturation: 78 },
  'Infrared': { saturation: 165, temperature: -30, contrast: 115 }, 'Thermal': { saturation: 180, temperature: 40, contrast: 125 },
  'Soft Focus': { blur: 2 }, 'Glow': { brightness: 108, blur: 1, vignette: 15 },
};
export const effectRecipe = (name: string, n: number): Recipe & { effect: string } => ({
  effect: name, contrast: 96 + (n * 9) % 36, saturation: 82 + (n * 7) % 44, ...(EFFECT_PRESETS[name] || {}),
});
/* Extra tone treatment layered on the photo for some effect families (used by both canvas and samples). */
export const effectFilter = (name?: string) => {
  if (!name) return '';
  const s = name.toLowerCase();
  if (/sketch|pencil|ink|emboss|comic|etch|hatch/.test(s)) return ' grayscale(1) contrast(1.45)';
  if (/watercolor|oil|paint|poster|cutout/.test(s)) return ' saturate(1.35) contrast(1.08) blur(.6px)';
  if (/motion|radial|tilt|long exposure|trail|warp/.test(s)) return ' blur(1.6px)';
  return '';
};
export type EffectKind = 'glow' | 'particles' | 'scan' | 'vignette' | 'fog' | 'warm';
export const effectKind = (name: string): EffectKind => {
  const s = name.toLowerCase();
  if (/glow|flare|leak|aurora|bloom|neon|laser|arc|firefly|prism|refraction/.test(s)) return 'glow';
  if (/rain|snow|dust|grain|noise|confetti|sparkle|glitter|star/.test(s)) return 'particles';
  if (/scanline|old tv|vhs|digital|glitch/.test(s)) return 'scan';
  if (/vignette|burnt edge|lomo/.test(s)) return 'vignette';
  if (/fog|haze|smoke|mist|frost|cloud|breeze/.test(s)) return 'fog';
  return 'warm';
};
const GLOWS: [string, string][] = [['255,170,90', '90,150,255'], ['255,110,160', '120,90,255'], ['90,230,200', '70,140,255'], ['255,210,90', '255,120,70'], ['170,120,255', '255,140,200'], ['120,200,255', '255,255,255']];
export const glowPalette = (name: string): [string, string] => GLOWS[hash(name) % GLOWS.length];

const svgUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const GRAIN = svgUri("<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1.4 -.2'/></filter><rect width='140' height='140' filter='url(#n)'/></svg>");
const dotsCache = new Map<string, string>();
const dots = (kind: string) => {
  let v = dotsCache.get(kind);
  if (v) return v;
  let body = '';
  for (let i = 0; i < 26; i++) {
    const x = (i * 53 + 11) % 100, y = (i * 37 + 17) % 100, r = .8 + (i % 4) * .55;
    if (kind === 'rain') body += `<line x1='${x}' y1='${y}' x2='${x - 3}' y2='${y + 11}' stroke='white' stroke-opacity='.55' stroke-width='.7'/>`;
    else if (kind === 'confetti') body += `<rect x='${x}' y='${y}' width='3' height='1.6' fill='hsl(${(i * 47) % 360} 90% 62%)' transform='rotate(${i * 31} ${x} ${y})'/>`;
    else if (kind === 'sparkle') body += `<path d='M${x} ${y - 3}L${x + .8} ${y - .8}L${x + 3} ${y}L${x + .8} ${y + .8}L${x} ${y + 3}L${x - .8} ${y + .8}L${x - 3} ${y}L${x - .8} ${y - .8}Z' fill='white' fill-opacity='.9'/>`;
    else body += `<circle cx='${x}' cy='${y}' r='${r}' fill='white' fill-opacity='.8'/>`;
  }
  v = svgUri(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'>${body}</svg>`);
  dotsCache.set(kind, v);
  return v;
};
const HALFTONE = svgUri("<svg xmlns='http://www.w3.org/2000/svg' width='6' height='6'><circle cx='3' cy='3' r='1.6' fill='black'/></svg>");

export function EffectSample({ name, n, k }: { name: string; n: number; k: number }) {
  const s = name.toLowerCase();
  const r = effectRecipe(name, n);
  const kind = effectKind(name);
  const css = recipeCss(r) + effectFilter(name);
  let ov: React.ReactNode = null;
  if (kind === 'glow') {
    const [a, b] = glowPalette(name);
    ov = <i className="ov" style={{ background: `radial-gradient(circle at 28% 26%, rgba(${a},.5), rgba(${b},.2) 45%, transparent 74%)`, mixBlendMode: 'screen' }} />;
  } else if (kind === 'particles') {
    ov = /grain|noise/.test(s)
      ? <i className="ov" style={{ backgroundImage: GRAIN, backgroundSize: '70px', mixBlendMode: 'overlay', opacity: .75 }} />
      : <i className="ov" style={{ backgroundImage: dots(/rain/.test(s) ? 'rain' : /confetti/.test(s) ? 'confetti' : /sparkle|glitter|star/.test(s) ? 'sparkle' : 'snow'), backgroundSize: '100% 100%' }} />;
  } else if (kind === 'scan') {
    ov = <>
      <i className="ov" style={{ background: 'repeating-linear-gradient(0deg, rgba(20,35,65,.5) 0 1px, transparent 1px 4px)', mixBlendMode: 'multiply' }} />
      {/glitch/.test(s) && <i className="ov" style={{ background: 'linear-gradient(90deg, rgba(255,0,80,.28), transparent 30%, transparent 70%, rgba(0,220,255,.28))', mixBlendMode: 'screen' }} />}
    </>;
  } else if (kind === 'vignette') {
    ov = <i className="ov" style={{ background: 'radial-gradient(circle at 50% 50%, transparent 24%, rgba(0,0,0,.62) 100%)' }} />;
  } else if (kind === 'fog') {
    ov = <i className="ov" style={{ background: 'linear-gradient(0deg, rgba(255,255,255,.6), rgba(255,255,255,.08))', mixBlendMode: 'screen' }} />;
  } else {
    ov = <i className="ov" style={{ background: 'rgba(220,170,120,.2)', mixBlendMode: 'soft-light' }} />;
  }
  return <Photo k={k} filter={css}><ToneOverlay r={r} />{ov}{/halftone|pixel|mosaic/.test(s) && <i className="ov" style={{ backgroundImage: HALFTONE, mixBlendMode: 'multiply', opacity: .6 }} />}</Photo>;
}

/* ---------- Stickers ---------- */
const BADGES: [string, string, string][] = [
  ['#7B61FF', '#B07CFF', '#fff'], ['#FF5E7E', '#FF9A5E', '#fff'], ['#12B3A8', '#5BE0A8', '#06201D'], ['#FFC93C', '#FF9F1C', '#2A1A00'],
  ['#2D7DFF', '#4FC3FF', '#fff'], ['#1F2330', '#3B4157', '#fff'], ['#FF4D9D', '#B14DFF', '#fff'], ['#F5F5F7', '#D7DAE3', '#14161C'],
];
export const stickerLook = (s: string) => {
  const hasEmoji = /\p{Extended_Pictographic}/u.test(s);
  const hasLetters = /[A-Za-z0-9]/.test(s);
  if (hasEmoji && !hasLetters) return { badge: false, c1: '', c2: '', fg: '' };
  const b = BADGES[hash(s) % BADGES.length];
  return { badge: true, c1: b[0], c2: b[1], fg: b[2] };
};

const STICKER_ASSETS: Record<string, string> = {
  '👑':'01.webp','❤️':'02.webp','🔥':'03.webp','⭐':'04.webp','✦':'05.webp','💎':'06.webp','🦋':'07.webp','🏅':'08.webp','🎁':'09.webp','🌹':'10.webp','🕶️':'11.webp','📸':'12.webp','✈️':'13.webp','📍':'14.webp','✨':'15.webp','💬':'16.webp','☕':'17.webp','🎵':'18.webp','😊':'19.webp','🌌':'20.webp'
};
/* Social-style icon stickers (original artwork, no platform logos). Exact label match.
   To add one: draw or export a 512px transparent WebP into public/stickers/social/,
   then add a line here with the exact label used in the sticker bank in App.tsx. */
const SOCIAL_ASSETS: Record<string, string> = {
  '▶ Subscribe': 'subscribe.webp',
  '👍 Like': 'like.webp',
  '↗ Share': 'share.webp',
  '🔔 Notify': 'bell.webp',
  'Hit Bell': 'bell.webp',
  'Comment': 'comment.webp',
  'Follow': 'follow.webp',
  'Trending': 'trending.webp',
  'Watch Now': 'watch.webp',
  'LIVE': 'live.webp',
};
export const stickerAssetPath = (value: string) => {
  if (SOCIAL_ASSETS[value]) return `/stickers/social/${SOCIAL_ASSETS[value]}`;
  const key = Object.keys(STICKER_ASSETS).find(k => value.includes(k));
  return key ? `/stickers/${STICKER_ASSETS[key]}` : undefined;
};

export function StickerChip({ s }: { s: string }) {
  const asset = stickerAssetPath(s);
  if (asset) return <img className="sticker-image" src={asset} alt={s} loading="lazy" />;
  const l = stickerLook(s);
  if (!l.badge) return <span className="stk-emoji">{s}</span>;
  return <span className="stk-badge" style={{ background: `linear-gradient(135deg, ${l.c1}, ${l.c2})`, color: l.fg }}>{s}</span>;
}

/* ---------- Templates ---------- */
const TEMPLATE_FONTS = ['Impact', 'Georgia', 'Arial', 'Times New Roman', 'Courier New', 'Trebuchet MS', 'Verdana', 'Palatino Linotype'];
const TEMPLATE_PALETTES = [
  ['#fff4d6','#f4b84a'], ['#ffffff','#9bd8ff'], ['#ffe4e8','#ff6384'], ['#fff3d5','#e7a33e'],
  ['#e9f5ff','#65b8ff'], ['#f7f0ff','#b38aff'], ['#ffffff','#63d2c2'], ['#fdf2e8','#d88f65']
];
export const templateSpec = (name: string, idx: number) => {
  const style = idx % 8, palette = TEMPLATE_PALETTES[style];
  return {
    x: style === 1 || style === 4 ? -105 : style === 3 ? 80 : 0,
    y: style === 0 || style === 3 ? -300 : style === 5 ? -210 : -255,
    color: palette[0], accent: palette[1],
    font: TEMPLATE_FONTS[style],
    size: style === 0 || style === 3 ? 88 : style === 1 ? 58 : style === 4 ? 66 : 72,
    bold: [0,2,3,4,6].includes(style), italic: [1,5,7].includes(style),
    align: style === 1 || style === 4 ? 'left' as const : 'center' as const,
    title: name.toUpperCase(),
    tag: style === 2 ? 'JUST FOR YOU' : style === 3 ? 'LIMITED EDITION' : style === 4 ? 'FEATURED STORY' : style === 6 ? 'NEW COLLECTION' : 'KROMAVEX STUDIO'
  };
};
export function TemplateSample({ name, idx, k }: { name: string; idx: number; k: number }) {
  const t = templateSpec(name, idx);
  const fit = Math.min(1, 1000 / (t.title.length * t.size * .6));
  const left = t.align === 'left' ? '12%' : '50%';
  return (
    <Photo k={k} className={'tpl tpl-style-' + (idx % 8)}>
      <i className="ov" style={{ background: `linear-gradient(180deg, rgba(8,9,14,.62), rgba(8,9,14,.10) 42%, rgba(8,9,14,.72)), linear-gradient(135deg, ${t.accent}22, transparent 65%)` }} />
      <span className="tpl-kicker" style={{ left, color: t.accent, textAlign: t.align }}>{t.tag}</span>
      <i className="tpl-accent" style={{ left, background: t.accent, width: `${idx % 3 === 0 ? 34 : 22}%` }} />
      <span className="tpl-title" style={{ left, top: `${50 + t.y / 9}%`, color: t.color, fontFamily: `"${t.font}", sans-serif`, fontWeight: t.bold ? 900 : 500, fontStyle: t.italic ? 'italic' : 'normal', textAlign: t.align, fontSize: `${(t.size * fit) / 12}cqw` }}>{t.title}</span>
      <span className="tpl-sub" style={{ left, top: `${50 + 315 / 9}%`, textAlign: t.align, fontSize: `${30 / 12}cqw` }}>YOUR MESSAGE • YOUR STORY</span>
    </Photo>
  );
}

const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-rounded']);
export const fontStack = (f?: string) => { const n = (f || 'Arial').trim(); return GENERIC.has(n.toLowerCase()) ? n : `"${n}"`; };
export const fontCss = (f: string) => `${fontStack(f)}, sans-serif`;

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="#FF4D6D" />
      <circle cx="20" cy="12" r="9" fill="#38E1A0" style={{ mixBlendMode: 'screen' }} />
      <circle cx="16" cy="20" r="9" fill="#4D7CFF" style={{ mixBlendMode: 'screen' }} />
    </svg>
  );
}
