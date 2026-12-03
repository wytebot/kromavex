# KromaVex — private, offline-ready photo studio

## Run locally

```bash
npm install
npm run dev
```

`npm run build` first runs `npm run fonts` (uses the network to fetch optional fonts, skips existing files, and falls back to system fonts when a download fails), then type-checks and builds `dist/`. Deploy `dist/` to Vercel or any static host.

## Local editing and online integrations

- Ordinary image import, composition, editing, project files, and export remain local-first. BYOK image generation/edit requests go directly from the browser to the selected AI provider. Billing, usage checks, and subscription status require an internet connection, Google sign-in, the Vercel API routes, and configured Firebase Admin/Firestore credentials.
- The service worker (`dist/sw.js`, generated at build time) caches static app assets for offline use. It explicitly bypasses `/api/` routes so authenticated usage, billing, and subscription responses are never stored in the shared Cache Storage. The online AI and billing routes are unavailable offline; local editing and export remain available.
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

## Professional editor implementation

This build now consolidates the editor into a responsive workspace: a central canvas, left tool rail and right inspector on desktop; a compact bottom rail and inspector sheet on mobile. The More panel contains secondary tools so the canvas stays clear.

Implemented controls include RGB/channel curves, HSL bands, three-way shadow/midtone/highlight tint grading, imported 3D .cube LUTs, tonal controls, adjustment layers, editable paint masks, brush hardness/opacity/flow, canvas blend modes, logical collapsible groups, layer transforms, text alignment/gradient/outline, session font import, adjustable effects, perspective correction, before/after comparison, project JSON, batch resizing, and PNG/JPEG/WebP/TIFF export.

The BYOK agent now supports specialist guidance for creative direction, retouching, colour, compositing, restoration, graphic design and product photography. It receives a reduced-size preview of the current canvas when the attempted reasoning model supports vision, validates a bounded operation plan, and inserts generative image-edit results as separate layers so the source remains available.

**Important:** this is a more capable browser editor, not yet a full Photoshop/Lightroom/Capture One replacement. See [PROFESSIONAL-TOOLS-STATUS.md](./PROFESSIONAL-TOOLS-STATUS.md) for the exact wired/partial/unimplemented list and release blockers. In particular, full RAW/PSD workflows, ICC colour management, frequency separation, liquify, automatic semantic segmentation, full colour wheels, nested groups, and text-on-path are not implemented; no placeholder controls are presented for them.

## Privacy

Image import, local composition, retouching and project editing run in the browser. The secure export workflow sends the rendered image to KromaVex `/api/export` so the server can enforce watermark/clean-export entitlements and generate TIFF where requested; the endpoint processes the image in memory and does not persist it. Direct server export requests are limited to 2.8 MB, so large exports may need to use the local supported path or await a future object-storage upload workflow.

When AI planning or image editing is used, the current canvas preview or selected image is sent directly from the browser to the provider(s) attempted by the user's configured BYOK routing, using the user's key. KromaVex does not proxy the AI request or pay the provider's usage charges. Provider privacy, retention, CORS, model capability and billing terms apply. API keys are held in memory by this client and are not written into project files or browser storage by the AI editor.

## BYOK AI image editing and billing backend (Vercel)

AI image editing uses the provider key entered by the user in the existing Image generation settings. The editor currently sends image-edit requests directly from the browser to OpenAI or an OpenAI-compatible Custom endpoint; other listed providers are generation-only unless they explicitly support the compatible `/images/edits` endpoint. No KromaVex-hosted AI key is required. Browser CORS and provider support apply.

Selection is painted locally over the image or supplied as a PNG mask. The editor does not claim automatic semantic segmentation for eyes, faces, people, or backgrounds; those selections must be painted or supplied by a compatible model/provider. A transparent mask region marks the area to edit. AI may still alter pixels outside the mask.

### Required Vercel environment variables

- `FIREBASE_SERVICE_ACCOUNT_JSON` — Firebase Admin service account JSON (server-only; keep it private).
- `FLW_CLIENT_ID` and `FLW_CLIENT_SECRET` — Flutterwave V4 OAuth credentials, server-only.
- `FLW_ENV` — `sandbox` or `live`.
- `APP_ORIGIN` — required canonical HTTPS origin used for payment return URLs; checkout fails closed when missing or invalid.
- `VITE_FLW_ENCRYPTION_KEY` — Flutterwave's AES-GCM card-field encryption key, used only in the client to encrypt card fields before transmission. It is not the Flutterwave API client secret.

No `OPENAI_API_KEY`, `OPENAI_IMAGE_EDIT_MODEL`, `SEGMENTATION_API_URL`, or `SEGMENTATION_API_KEY` is required.

### Flutterwave V4 behavior

The checkout is non-recurring: `$1.99 / 7 days`, `$4 / 30 days`, `$45 / 365 days`. It encrypts card number, expiry, CVV, and PIN in the browser before sending only encrypted fields to the server. OTP and PIN authorization are handled as bank/processor challenges; raw PINs are never sent to the backend. Payment is granted only after the server retrieves the V4 charge and checks successful status, exact amount, currency, reference, and charge ID. Subscription activation is transactionally idempotent: re-verifying one payment cannot extend the subscription repeatedly. Firestore stores the payment and expiry. Configure Firestore access for the Admin service account. This integration must be tested in Flutterwave sandbox before live credentials are used.

### Important integration boundaries

- AI image-edit requests use the user's configured BYOK key and are sent directly to the selected provider. KromaVex does not pay for or proxy these AI requests.
- Local painted masks and uploaded PNG masks are supported; automatic semantic segmentation is not bundled.
- Premium tool/free-use checks call the authenticated `/api/usage` endpoint. The export endpoint applies the watermark and clean-export entitlement on the server. Editing and composition still run in the browser, so this is not a trusted server-side project renderer; do not rely on client-side visual locks to protect premium editing tools.
- AI images are resized to 1024 px on the client to reduce data use.
- Run `npm install` and `npm run build`, then test AI provider CORS/edit support and every payment authorization branch in Flutterwave sandbox before deploying live.

## Google sign-in and server-authoritative Pro access

KromaVex remains usable for local editing without an account. Google sign-in is requested only when a user tries to consume a premium allowance or open checkout. Firebase Auth must have the Google provider enabled, and the deployed domain must be listed under Firebase Authentication → Settings → Authorized domains. Existing anonymous Firebase sessions are upgraded by linking Google when possible; if the Google account already belongs to another Firebase user, the app signs into that account instead.

Premium subscription status and the distinct-item free-use ledger are checked by the authenticated `/api/usage` endpoint and stored in Firestore. The browser no longer grants premium access from a locally cached entitlement or falls back to a client-side usage counter when the API is unavailable. The Firestore payment-verification transaction prevents duplicate subscription grants for the same payment reference. The server accepts only Google-authenticated Firebase ID tokens for billing and usage endpoints. Keep `FIREBASE_SERVICE_ACCOUNT_JSON`, Flutterwave client credentials, and `APP_ORIGIN` in server environment variables; do not expose service-account or Flutterwave client secrets in frontend variables.

The editor's sample tiles use seeded random photo samples with a generated SVG fallback when the sample image host is offline. Added assets include 50 additional entries for filters, effects, templates, and fonts, plus 50 additional stickers in each sticker category. Canvas touch gestures support selecting a visible layer by tapping it, dragging to move, and two-finger pinch to scale and reposition.

## Secure server-side export

All editor exports are posted to `/api/export`. The server decodes and re-encodes the image with Sharp. Non-premium exports receive a server-applied KromaVex watermark; a modified browser client cannot request a clean export without a verified Google Firebase ID token and server-side allowance. Signed-in free accounts receive up to five clean exports per rolling 24-hour window; active subscriptions receive clean exports while the subscription is valid. Export source images are processed in memory and are not persisted by this endpoint. The endpoint rejects direct request uploads over 2.8 MB (the safe ceiling for Vercel's serverless request-body limit) and images over 16,000 px per side / 50 megapixels. Deployments must include the `sharp` dependency and enough Vercel function memory for the largest supported export.

## Native Android setup

This repository now includes Capacitor configuration and native Google authentication wiring. Generate the Android platform after installing dependencies:

```bash
npm install
npm run build
npm run android:setup
```

Then add your Firebase Android configuration at `android/app/google-services.json`, enable Google as a Firebase Authentication provider, and register the Android package `com.kromavex.editor` with the debug, upload, and Play App Signing SHA-1/SHA-256 fingerprints. Ensure the Android OAuth client is created in the same Firebase/Google Cloud project. Open Android Studio with `npm run android:open`, build a debug APK, and test sign-in, billing return flows, file selection, downloads, gestures, app background/restore, and back navigation on physical devices. Never commit `google-services.json` or signing keys.

The Android project is generated from the Capacitor platform package at setup time; it is not pre-generated in this source archive. An APK is not included.

## BYOK multi-step editing agent

The AI Chat panel includes **Execute complex task** and specialist-role selection. It can send a reduced-size current-canvas preview to configured vision-capable reasoning providers during Auto fallback, validates a bounded multi-step plan, then applies supported local operations in one undoable transaction. Generative image edits are inserted as separate layers; OpenAI, Gemini and compatible Custom endpoints have built-in edit adapters. Configure a separate text-capable **Agent reasoning model**; image models and reasoning models are not interchangeable. A selected model must support image input to interpret the preview. See [AI-AGENT-OPERATIONS.md](./AI-AGENT-OPERATIONS.md) and [PROFESSIONAL-TOOLS-STATUS.md](./PROFESSIONAL-TOOLS-STATUS.md) for provider support and remaining limitations.


## Visual libraries and batch editing

See [LIBRARY-BATCH-UPDATE.md](./LIBRARY-BATCH-UPDATE.md) for the generated sticker artwork, font/filter/effect/template library improvements, batch edit options and validation limits.
