# KromaVex — private, offline-ready photo studio

## Run locally

```bash
npm install
npm run dev
```

`npm run build` first runs `npm run fonts` (needs network on the build machine; it skips files already present and never fails the build), then type-checks and builds `dist/`. Deploy `dist/` to Vercel or any static host.

## Local editing and online integrations

- Ordinary image import, composition, editing, project files, and export remain local-first. AI region editing, AI segmentation, billing, and subscription status require an internet connection and the configured Vercel API routes. Firebase anonymous authentication is used to identify requests; enable Anonymous sign-in in Firebase Authentication.
- The service worker (`dist/sw.js`, generated at build time) caches the app shell for offline use. The online AI and billing routes are unavailable offline; local editing and export remain available.
- Service workers only run in production over HTTPS (or localhost): use `npm run build && npm run preview` to test offline mode.
- Text-to-image generation in AI Chat still uses the configured BYOK providers directly from the browser, as described below.

## Get your API keys (AI image generation only)

Keys are created on each provider's own site and pasted into AI Chat → "Image generation". Links are also shown in the app.

| Provider | Create a key |
| --- | --- |
| OpenAI | https://platform.openai.com/api-keys |
| Google Gemini | https://aistudio.google.com/apikey |
| OpenRouter | https://openrouter.ai/keys |
| xAI Grok | https://console.x.ai |
| Together AI | https://api.together.ai/settings/api-keys |
| Custom | your OpenAI-compatible host's dashboard |

## Roadmap: features to beat mainstream editors

1. **Auto enhance (done)** — one tap, fully on-device: analyses levels, white balance and colour richness and sets editable sliders. Undoable; no upload.
2. **Before/after split slider and live histogram with clipping warnings (done)** — drag across the canvas to compare the original with your edits; the Adjust tab shows an RGB histogram and the % of clipped highlights/shadows.
3. **Curves (RGB + per-channel) and per-colour HSL mixer (done)** — monotone-cubic curves with presets, and an 8-band hue/saturation/luminance mixer; both non-destructive and saved in project files.
4. Offline background removal (needs a bundled on-device model).
5. Batch export / resize of many photos at once.
6. Freeform crop with straighten grid.

## Implemented in this build

- Local image import and multi-layer image/text/sticker composition.
- Layer visibility, delete, duplicate, lock/unlock, opacity, scale, rotation, flip and pointer-drag positioning.
- Non-destructive brightness, contrast, saturation, exposure approximation, temperature/tint (per-channel colour balance), Auto enhance, highlights/shadows approximation, blur, vignette and a 3×3 convolution-based sharpening pass. Local dodge, burn, blur, sharpen, red-eye reduction, skin-softening, clone stamp and healing brushes are also available.
- 150 filter presets. Presets use deterministic tonal recipes; they are not 150 individually hand-tuned LUTs or professional colour profiles.
- 150 effect presets. Effects map to browser-canvas overlay/texture treatments and may also apply tone adjustments. This is a lightweight compositor, not a full GPU effect engine; some named treatments share rendering families.
- 150 stickers in each of six categories: Popular, Social, Reactions, Chat, Emojis and Shapes. These are text/emoji sticker layers, not an external vector sticker pack.
- 150 font-family choices across Sans serif, Serif, Display, Script and Monospace categories. About 107 are open-source Google families that `npm run fonts` downloads into `public/fonts` (latin subset, regular weight, Fontsource via jsDelivr) and declares in `src/fonts.css`; the app marks these with • and loads them before drawing text so previews and exports use them. The remaining choices (Arial, Georgia, Impact, etc.) are proprietary/system fonts that cannot be bundled and still depend on the device.
- 100 categorized text-layout starters. Selecting one adds editable headline and subtitle layers; it is not a fully art-directed template with custom graphics.
- Pixel Converter: exact target width/height resizing, optional aspect-ratio lock, contain/cover/stretch modes, PNG/JPEG/WebP output, and browser-side high-quality resampling. Example: 500 × 420 → 450 × 230.
- Non-destructive center crop presets for common aspect ratios, included in preview and export. Four-corner perspective correction (non-destructive, drag handles then Apply) and a ±15° straighten slider with auto-zoom are available. Freeform crop handles and live straighten grid guides are not implemented.
- Circular erase-stroke masking, brush size, clear mask and source preservation in the project model. Brush strokes are stored in stage coordinates and mapped through the layer's position, scale, rotation and flips at render time.
- Undo/redo for standard edits, editable project JSON save/open with embedded data-URL image sources.
- PNG/JPEG/WebP export. PNG is lossless; JPEG/WebP use the selected encoder quality. High-quality mode renders the 4:3 editor composition up to 4× stage resolution, scaling against the imported image dimensions. It cannot restore detail absent from the source image and does not preserve every source aspect ratio as the composition stage is fixed at 4:3.
- Responsive dark editing workspace with horizontal tool navigation and a layer timeline inspired by mobile video editors.

## Not implemented / limitations

- This is not a production-complete CapCut replacement. AI chat only recognizes a few local adjustment commands. Text-to-image generation with your own keys is available from the AI Chat tab (OpenAI, Google Gemini, OpenRouter, xAI Grok, Together AI, or any OpenAI-compatible endpoint) and adds the result as a new layer. OpenRouter gives one key access to many other image models (FLUX, Seedream, Recraft, etc.). Auto mode is a rule-based router (`src/imageGen.ts`): it tries your configured providers in your priority order, puts OpenAI/Gemini first when the prompt asks for legible text, falls back when a provider fails (auth, quota/rate limit, outage, timeout, CORS), and tries recently failed providers last for a few minutes. It never retries a content-policy refusal on another provider. It does not benchmark providers or pick by price; the order is yours. Generative fill, object removal, background removal, image-to-image/provider-backed edits of existing layers and Stability AI are not implemented.
- Clone stamp and healing brush are implemented as browser-side source-sampling brushes (aligned offset, feathered edge). Healing matches the average tone of the target to the copied texture; it is not gradient-domain/Poisson blending or content-aware fill. Strokes sample the original (pre-retouch) pixels, so a stroke cannot clone from an earlier clone.
- Crop supports center aspect-ratio presets only; freeform crop handles and arbitrary canvas resize are not implemented. Perspective correction is a manual four-corner projective warp (bilinear resampling, source capped at 4096 px per side for the warp) with no automatic edge/horizon detection or lens-distortion correction. Changing the crop resets perspective. Brush strokes are stored in stage space, so editing perspective or straighten after retouching can shift existing strokes relative to the picture.
- Filters/effects are browser-canvas approximations, not 100 separate professional-grade algorithms. Some tonal controls are approximations rather than RAW colour science. System font choices may fall back if not installed. Bundled fonts only cover latin glyphs and weight 400 (no bold/italic files), and are downloaded by `npm run fonts` (run automatically before every `npm run build`); if that step could not reach the network, the app falls back to system fonts.
- Mask painting is a simple circular erase-stroke mask, not a full professional mask/feather/selection engine. Mask coordinates are stored relative to the preview stage.
- High-quality export is a high-resolution canvas render (up to 4× the 1200 × 900 editor stage), not native RAW processing or guaranteed full source-pixel preservation for every mixed-aspect composition.
- Projects are stored/exported as JSON files by the user; no cloud storage or account sync is configured. Large projects may exceed browser memory limits.
- No payment system, subscription enforcement, cloud storage, analytics or server backend is configured.

## Privacy

Image import, composition, project files and exports are handled in the browser. The current MVP does not send images to KromaVex servers. If you use the optional image-generation panel, your prompt is sent directly from your browser to the provider that serves it, using your own API key; nothing goes through KromaVex servers, and your photos are never uploaded for generation. Keys are held in memory only, never written to project files or browser storage, but a browser-only app cannot hide them from dev tools or extensions, so use restricted, low-limit keys. Providers may reject browser (CORS) requests; model names change often, so every model field is editable. The provider adapters and router were written from the providers' documentation and tested with mocked responses (request shapes, fallback, cooldown, policy stop, cancel); they have not been run against live provider accounts in this build.

## BYOK AI image editing and billing backend (Vercel)

AI image editing uses the provider key entered by the user in the existing Image generation settings. The editor currently sends image-edit requests directly from the browser to OpenAI or an OpenAI-compatible Custom endpoint; other listed providers are generation-only unless they explicitly support the compatible `/images/edits` endpoint. No KromaVex-hosted AI key is required. Browser CORS and provider support apply.

Selection is painted locally over the image or supplied as a PNG mask. The editor does not claim automatic semantic segmentation for eyes, faces, people, or backgrounds; those selections must be painted or supplied by a compatible model/provider. A transparent mask region marks the area to edit. AI may still alter pixels outside the mask.

### Required Vercel environment variables

- `FIREBASE_SERVICE_ACCOUNT_JSON` — Firebase Admin service account JSON (server-only; keep it private).
- `FLW_CLIENT_ID` and `FLW_CLIENT_SECRET` — Flutterwave V4 OAuth credentials, server-only.
- `FLW_ENV` — `sandbox` or `live`.
- `APP_ORIGIN` — optional canonical app origin used for payment return URLs.
- `VITE_FLW_ENCRYPTION_KEY` — Flutterwave's AES-GCM card-field encryption key, used only in the client to encrypt card fields before transmission. It is not the Flutterwave API client secret.

No `OPENAI_API_KEY`, `OPENAI_IMAGE_EDIT_MODEL`, `SEGMENTATION_API_URL`, or `SEGMENTATION_API_KEY` is required.

### Flutterwave V4 behavior

The checkout is non-recurring: `$1.99 / 7 days`, `$4 / 30 days`, `$45 / 365 days`. It encrypts card number, expiry, CVV, and PIN in the browser before sending only encrypted fields to the server. OTP and PIN authorization are handled as bank/processor challenges; raw PINs are never sent to the backend. Payment is granted only after the server retrieves the V4 charge and checks successful status, reference, currency, and amount. Firestore stores the payment and expiry. Configure Firestore access for the Admin service account. This integration must be tested in Flutterwave sandbox before live credentials are used.

### Important integration boundaries

- AI image-edit requests use the user's configured BYOK key and are sent directly to the selected provider. KromaVex does not pay for or proxy these AI requests.
- Local painted masks and uploaded PNG masks are supported; automatic semantic segmentation is not bundled.
- The current app's premium feature gating/free-use counters are not comprehensively connected to the subscription record yet. The billing API exposes active subscription status at `GET /api/billing/status`; connect that status to premium tool/export gates before charging real users.
- AI images are resized to 1024 px on the client to reduce data use.
- Run `npm install` and `npm run build`, then test AI provider CORS/edit support and every payment authorization branch in Flutterwave sandbox before deploying live.
