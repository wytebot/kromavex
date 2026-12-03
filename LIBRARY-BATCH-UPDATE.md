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

Filter, effect and template cards rotate through 22 bundled photographs:

- 17 street and studio portraits (`public/library-samples/portrait-01.webp` to `portrait-17.webp`, 800 px square WebP)
- 5 retained originals placed every fourth slot: `cat.webp`, `cafe.webp`, `beach.webp`, `mountain.webp`, `burger.webp`

The rotation is defined in `PHOTO_SAMPLES` in `src/looks.tsx`, and `public/library-samples/manifest.json` lists the same order. The photos are preview assets and are not automatically inserted into user projects.

## Not yet done

- Stickers are still the original generated illustration pack. Professional packs (for example CapCut's) are proprietary and cannot be bundled without a license; use licensed or original art instead.
- Fonts need `npm run fonts` in a networked environment before the font list shows real families.

## Social icon stickers

- Nine original icon stickers in `public/stickers/social/`: Subscribe, Like, Share, Bell, Comment, Follow, Trending, Watch Now, LIVE. They are generated artwork with no platform logos or trademarks.
- Labels map to files in `SOCIAL_ASSETS` in `src/looks.tsx` by exact text match. The import sanitizer in `src/App.tsx` accepts `/stickers/social/<name>.webp` paths, so saved projects keep these layers.
- To add more: export a 512 px transparent WebP into `public/stickers/social/`, add a line to `SOCIAL_ASSETS`, and add the label to the sticker bank.
