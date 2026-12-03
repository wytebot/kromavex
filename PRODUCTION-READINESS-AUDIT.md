# KromaVex production wiring audit

## Wired in this pass

### Server-authoritative export
- Added `POST /api/export`, which decodes and re-encodes PNG/JPEG/WebP images with Sharp on the server (and can emit TIFF from a PNG canvas render).
- Every export passes through the server renderer. Non-premium exports receive a server-side KromaVex watermark; a client cannot disable it by changing local React state or removing the browser watermark function.
- Clean exports require a verified Google Firebase ID token. The server checks the live subscription document, otherwise grants at most five clean exports per rolling 24-hour window per Google account.
- Exported files are processed in memory and are not persisted by this endpoint.
- Direct request payloads are capped at 3 MB because Vercel Functions impose a request-body ceiling; larger original images require a future direct-to-object-storage upload path. The editor canvas can still render locally, but oversized exports will be rejected with a clear error.

### Capacitor Android and native Google sign-in
- Added Capacitor 6 core, Android, CLI, splash-screen, status-bar, and Firebase Authentication dependencies.
- Added `capacitor.config.ts` with package ID `com.kromavex.editor`, app name, native splash/status-bar configuration, and Google-only native authentication.
- Native sign-in invokes the Android Google account chooser and exchanges the returned Google credential into the existing Firebase JavaScript Auth session, so the current Firebase ID-token backend continues to work.
- Added `npm run android:setup` to generate the Android platform and sync plugins after dependency installation.
- The Android platform source is generated at setup time and is not included as a pre-generated `android/` directory. `google-services.json`, SHA fingerprints, Android OAuth client configuration, Android Studio build, and device QA remain deployment-owner tasks.

### Existing hardening retained
- Payment activation is transactionally idempotent.
- Flutterwave payment status, amount, currency, reference, and charge ID are checked before activation.
- Checkout origin is pinned to `APP_ORIGIN`; Flutterwave environment selection fails closed.
- Firebase ID tokens are verified with revocation checking and Google provider enforcement.
- Service worker API caching is bypassed.
- Security headers and OTP/PIN authorization paths remain in place.

## Validation completed in this environment
- ZIP integrity: passed.
- TypeScript/TSX syntax transpilation: all 13 `.ts`/`.tsx` source files, zero syntax diagnostics.
- JSON parsing: `package.json`, `vercel.json`, and web manifest passed.
- JavaScript syntax checks: font-fetch and Android setup scripts passed.
- Manual source inspection: export entitlement checks, server-side watermark path, native auth credential exchange, and Capacitor setup path.

## Not verified / release blockers
- `npm install --no-audit --no-fund` timed out. Therefore `npm run typecheck` and `npm run build` have not passed and must be run in CI or a machine with registry access.
- Flutterwave sandbox charge/OTP/PIN/3DS/decline/retry and duplicate-verification tests have not been run.
- Firebase service-account permissions, Firestore rules, Google provider, authorized domains, Android OAuth client, SHA-1/SHA-256, and `google-services.json` have not been validated against the owner's live Firebase project.
- Capacitor Android platform generation, Gradle build, APK signing, native Google account chooser, app lifecycle, back navigation, and physical-device testing have not been run.
- The server export endpoint accepts up to 2.8 MB direct uploads due to Vercel request-body constraints. For larger exports, configure direct object-storage uploads (for example Vercel Blob) and have the renderer fetch a verified private object rather than increasing the function body limit.
- AI providers remain BYOK client-side calls. Provider availability, CORS, quotas, and latency are external; no implementation can guarantee zero delay. The editor assistant is still a bounded command assistant, not a general autonomous agent.

## Required deployment configuration
- `FIREBASE_SERVICE_ACCOUNT_JSON`
- `FLW_CLIENT_ID`, `FLW_CLIENT_SECRET`, explicit `FLW_ENV=sandbox` for validation, and `APP_ORIGIN`
- `VITE_FLW_ENCRYPTION_KEY` for the existing browser-side card-field encryption
- Firebase Google provider enabled and authorized deployment domain configured
- For Android: `android/app/google-services.json`, Android OAuth client, and registered debug/upload/Play App Signing certificate fingerprints

Do not enable live billing until sandbox tests and a successful production build have passed.

## Professional workspace and editing pass (December 2026)

- Consolidated the editor into a responsive desktop workspace (left tool rail, central canvas, right inspector) and a mobile layout (bottom rail and inspector sheet).
- Added non-destructive adjustment layers, canvas blend modes, editable brush masks with reveal/hide/invert and hardness/opacity/flow, logical collapsible layer groups, thumbnails, and drag-to-reorder on desktop.
- Added whites/blacks/vibrance/clarity/dehaze approximations, three-way tonal tint grading, and 3D `.cube` LUT import/application (2–33 points per channel).
- Added session-only font file import and text alignment/gradient/outline controls.
- Added specialist AI role guidance and a downscaled canvas preview for vision-capable planning models. AI image edits are now inserted as separate layers rather than replacing the original source layer.
- Added server-side TIFF generation from the PNG canvas render, alongside PNG/JPEG/WebP.
- Added `PROFESSIONAL-TOOLS-STATUS.md`, which explicitly records what is wired and what remains unsupported. RAW/PSD, ICC/16-bit colour pipelines, automatic semantic selection, frequency separation, liquify, full nested groups, and other advanced items remain release roadmap work.

## Validation for the professional workspace pass

- TypeScript/TSX syntax transpilation: all `.ts`/`.tsx` source files passed with zero syntax diagnostics.
- Isolated strict TypeScript check for `src/agent.ts` and `src/imageGen.ts`: passed.
- Full application typecheck and Vite build were not run successfully in this environment because project dependencies could not be installed. The application must still be installed/built in CI before release.
- Live provider tests, TIFF runtime test through Sharp, Android device tests and responsive visual QA remain outstanding.
