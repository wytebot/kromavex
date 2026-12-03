# KromaVex professional-tools implementation status

This file distinguishes working features from features that are not yet implemented. Do not market the latter as available.

## Implemented and connected in this build

- Responsive editor workspace: central canvas, left tool rail and right inspector on desktop; bottom tool rail and inspector sheet on narrow screens.
- Core image adjustments: brightness, contrast, saturation, exposure, temperature, tint, highlights, shadows, sharpness, blur and vignette.
- Extended tonal controls: whites, blacks, vibrance, clarity and dehaze approximations; RGB tone curves; per-channel curves; HSL bands; three-way shadow/midtone/highlight tint grading.
- Editable adjustment layers with opacity, blend mode and independently paintable reveal masks.
- Image-layer masks with reveal/hide painting, hardness, opacity, flow and inversion.
- Layer blend modes supported by the browser canvas compositor: Normal, Multiply, Screen, Overlay, Soft Light, Hard Light, Darken, Lighten, Color Dodge, Color Burn, Difference and Exclusion.
- Logical layer groups with collapsible group headings and group visibility controls. Group opacity and nested groups are not implemented.
- Layer visibility, locking, opacity, transform, duplicate, reorder forward/backward, rename and selection.
- Retouch brushes: dodge, burn, blur, sharpen, red-eye reduction, smoothing, clone and a basic source-blend healing approximation. Brush size, hardness, opacity and flow are available. This is not a frequency-separation or content-aware healing engine.
- Crop ratios, straighten, rotate, flip and four-point perspective correction.
- Text layers with font selection, session-only TTF/OTF/WOFF/WOFF2 font import, size, bold/italic, alignment, character spacing, outline, shadow and gradient fill.
- Effects with adjustable effect strength; filters, effects, stickers and templates remain accessible through the consolidated tool rail / More panel.
- AI editing planner with selectable specialist guidance (creative director, retoucher, colourist, compositor, restoration, graphic designer and product photographer), a downscaled canvas preview for vision-capable models, provider fallback and an allowlisted operation schema.
- AI image-edit results are inserted as separate editable layers so the original image is preserved. AI Select results follow the same pattern.
- Before/after comparison, undo/redo history (bounded to 40 snapshots), project JSON save/open, and batch image resizing.
- Secure server-rendered PNG, JPEG, WebP and TIFF export. TIFF is generated server-side from a PNG render; TIFF quality is lossless/LZW and therefore has no quality slider.

## Not implemented; no fake controls are exposed

- Full frequency separation, professional content-aware healing/patch, liquify/mesh warp, automatic eye/teeth/hair retouch, automatic red-eye detection and subject-aware portrait masks.
- Automatic AI subject/person/sky/hair segmentation. AI Select currently uses a user-painted/uploaded mask and a compatible image-edit provider; the agent sees a rendered canvas preview but does not perform segmentation itself.
- Full professional colour-wheel controls, 1D LUTs, ICC profile management, 16-bit processing or calibrated Adobe RGB / Display P3 colour pipelines.
- Full nested group compositing, group opacity, clipping masks, smart objects, vector paths, text-on-path, variable-font axes, text warping and full paragraph layout. Imported fonts are session-only and are not embedded in project JSON.
- Lens-profile correction, chromatic-aberration correction, vanishing-point editing and content-aware crop.
- RAW development for DNG/CR2/CR3/NEF/ARW and layered PSD import/export. The browser decoder and current package set do not provide a reliable complete RAW/PSD pipeline.
- Batch application of full editing recipes; the current Batch tool is a batch image resizer/converter.
- EXIF editing, DPI controls, ICC embedding, watermark placement controls, export sharpening presets and direct-to-object-storage export for files exceeding the current Vercel request-size limit.
- Unlimited history; history is intentionally capped at 40 snapshots to reduce memory exhaustion on mobile devices.

## Release validation still required

- `npm install`, `npm run typecheck` and `npm run build` on a registry-connected CI runner.
- Browser tests on desktop and Android, including touch/stylus input, large images, memory pressure, export, undo/redo and project restore.
- Live BYOK provider tests with actual keys and supported vision/image-edit models. Provider CORS, model capabilities, quotas and billing are external dependencies.
- Firebase, Flutterwave and server export integration tests in sandbox before production billing is enabled.
- Android Capacitor build and physical-device sign-in tests.

A browser canvas editor cannot be declared equivalent to Photoshop, Lightroom or Capture One based on UI wiring alone. The unimplemented items above require additional image-processing engines, format decoders, colour-management libraries and device testing.

## Mobile creative-library refresh (December 2026)
- Filter, effect, sticker, font, and text-template libraries now share a reference-led selection layout with a live canvas preview, active-stack count, and a direct route to the layer stack.
- Filter/effect samples and text-template samples use a five-column mobile grid with larger portrait thumbnails; stickers use dedicated white artwork tiles and labels; fonts use a larger two-line specimen (`Aa` / `Coastal`) and category-specific preview styling.
- The font picker now lists bundled typefaces plus a small set of common system fonts, instead of presenting dozens of unavailable names that collapse to the same system fallback.
- The production font-fetch step now fails the build if fewer than 20 font families are successfully bundled. This prevents quietly deploying a misleading font library when the font CDN is unavailable.
- The mobile editor tool sheet has been given a little more vertical room while keeping the canvas as the main workspace. The preview is a separate render of the current layer composition and does not reduce the exported canvas resolution.

Validation note: source syntax checks pass. A full production build and Android/device visual test still require dependency installation and a network-enabled font-bundling step; those have not been claimed as completed in this environment.
