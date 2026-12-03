# KromaVex visual library and batch editing update

## Included

- 20 original generated sticker illustrations, cropped from a single artwork sheet, background-segmented, alpha-preserved and shipped as optimized WebP assets in `public/stickers/`.
- Sticker cards use the actual illustrations. Selecting a mapped sticker adds the same image asset as an editable, transformable sticker layer; the asset path is preserved by project save/import validation.
- Filter and effect cards continue to use the same recipe/overlay families as the editor renderer, with additional specific canvas treatments for pixelation, halftone/newsprint, duotone and RGB glitch/long-exposure families.
- Template previews now show more varied typography, palette, alignment and label treatments. Applying a template creates editable title, subtitle and signature text layers rather than flattening the design.
- Font cards use distinct specimens and only list downloaded bundled font families (plus guaranteed system fonts and user-imported fonts), avoiding false font choices that all fall back to the same generic face.
- The editor stage gets more room on mobile and desktop by reducing the mobile sheet height and desktop inspector width.
- Batch editing now applies a shared filter preset plus exposure, saturation and temperature to every processed image, in addition to resizing/cropping, format conversion, quality and naming controls.
- Batch processing has a 100-megapixel per-output safety cap, a 256 MB ZIP safety cap, and object URL cleanup when items are removed or cleared.

## Important behavior notes

- Filter/effect preview cards are illustrative previews; exact results depend on the active photo, layer stack, opacity and effect strength.
- Template text remains editable. The preview is a style reference, not a flattened background image.
- Batch processing works on the images added to the Batch panel. It does not automatically flatten the current multi-layer editor project into a batch recipe.
- Sticker artwork is a generated original illustration pack; social-platform logos are not included.

## Validation

- TypeScript/TSX transpilation completed without syntax diagnostics.
- ZIP archive integrity was checked after packaging.
- Full `npm run typecheck` / production build and browser/device visual tests remain unverified in this environment because the project dependencies are not installed. Run `npm install` and `npm run build` in a network-enabled environment before deployment.


## Real photo sample pack

- `public/library-samples/beach.webp`
- `public/library-samples/burger.webp`
- `public/library-samples/cafe.webp`
- `public/library-samples/mountain.webp`
- `public/library-samples/cat.webp`

The images are bundled locally and rotated deterministically through library cards. Card overlays and CSS image treatments are applied above the actual photographs. These are preview assets and are not automatically inserted into user projects.
