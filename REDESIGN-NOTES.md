# KromaVex mobile-first redesign

- Phone-width layout only (max 480px, centred on larger screens), safe-area aware, dark photo-first UI.
- Home: new project, six tool shortcuts with live samples, current project.
- Editor: full-width canvas, collapsible tool sheet, scrollable tool dock (More holds Curves, Colour, Retouch, Mask, AI, Resize, Batch, Upgrade, Save, Open).
- Samples: filters, effects and templates use random photos (picsum.photos, seeded per session) with the real tone/overlay recipe applied; offline falls back to a built-in painted scene. Stickers render as badges (same look on canvas). Fonts show "Aa" in their own face; picking one with no text selected adds a text layer.
- Shared recipes live in src/looks.tsx so samples match what is applied to the canvas.
- Fixes: filter temperature/tint no longer carry over, exposure/tint/etc. sliders centred at 0, slider drags no longer flood undo history.
- Run `npm install && npm run build` before deploying (dependencies could not be installed here; the UI was verified in a stubbed browser harness).

## Free vs Pro
- Free forever: all AI tools (AI assist, AI select, auto enhance, image generation), Adjust, Crop, Text, Layers, Mask, Resize, 14 filters, 8 effects, 24 stickers per category, watermarked export.
- Paid: remaining filters/effects/stickers, Curves, Colour mixer, Retouch, Frame, Batch, Perspective, Grain/Fade, text outline/shadow/spacing, export without watermark.
- 5 free uses in total across paid things. Each distinct item, tool or watermark-free export counts once; reusing an item you already unlocked is free. After 5, a paywall opens.
- `api/usage.ts` (new) keeps the ledger and Pro status per account in Firestore (`kromavexUsage`, `kromavexSubscriptions`); the app caches the last state so Pro works offline until expiry, and falls back to an on-device ledger if the API is unreachable.
- Limits: the app is client-side, so a determined user can bypass checks; anonymous accounts mean clearing site data starts a new free allowance. Tie Pro to an email/login if that matters.
- AI image generation still uses the user's own provider keys (BYOK), so providers bill them directly.
- New tools: Frame (background, size, corners, border), Grain, Fade, text bold/italic/outline/spacing/shadow, layer reorder.
