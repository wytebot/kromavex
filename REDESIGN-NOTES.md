# KromaVex interface redesign

## What changed
- Replaced the dark, editor-first launch view with a light, mobile-first Photo Editor dashboard inspired by the supplied references.
- Added dashboard actions for importing a photo, AI enhancement, and templates; a searchable current-project card; and a persistent bottom navigation bar.
- Added an editor back-navigation header with undo/redo, project save/open, and export actions.
- Restyled the existing canvas, tool panels, tabs, sliders, timeline, dialogs, controls, and empty states with a consistent white/blue visual system.
- Added IndexedDB autosave/restore for the current editable project so a refresh can restore its layers without storing image data in localStorage.
- Preserved existing editing, filters, crop, retouch, layers, AI, export, and billing components.

## Validation
- App.tsx passed TypeScript/JSX transpilation syntax diagnostics.
- A full dependency-backed typecheck/build could not be completed in this environment because npm dependency installation timed out. Run `npm install` and `npm run build` in the project environment before deployment.

## Scope note
The dashboard currently keeps one auto-saved working project, rather than a multi-project cloud library. Project data is stored locally in IndexedDB on the user's device. The existing explicit Save project action still exports a portable editable JSON project.
