# KromaVex BYOK Editing Agent

## What this adds

The AI Chat panel now has two separate paths:

- **Send** keeps the existing deterministic, single-command controls.
- **Execute complex task** asks a user-selected BYOK text model to produce a bounded JSON edit plan, validates every operation, then applies the plan as one undoable canvas transaction.

The agent receives layer names/types/visibility/lock state, available filter/effect/font catalogs, and a reduced-size JPEG preview of the current rendered canvas. The preview is sent directly to each configured reasoning provider that Auto routing attempts, until planning succeeds; it is not uploaded to KromaVex for planning. The provider must support image input for visual interpretation; text-only models may reject the request and Auto routing can try another configured provider. The agent cannot run arbitrary JavaScript, issue network requests from a generated plan, delete layers, or access other projects. The specialist selector adds role-specific instructions for creative direction, retouching, colour grading, compositing, restoration, graphic design and product photography; it is one bounded planner with role guidance, not seven independent autonomous models.

## Supported executable operations

- Local adjustments: brightness, contrast, saturation, exposure, temperature, tint, highlights, shadows, sharpness, blur, vignette, grain, fade, whites, blacks, vibrance, clarity and dehaze.
- Exact catalog filters and effects (existing premium gates remain in force).
- Layer transform: rotation, scale, opacity, position and flips.
- Add editable text, duplicate selected layer and show/hide selected layer.
- Generative image-to-image edit: background replacement, object removal and similar pixel synthesis through a supported image-edit API. Each returned result is inserted as a separate editable image layer; the original source layer remains available.

The agent limits plans to 12 operations and clamps numeric values before applying them. Unknown operations and malformed values are discarded. Locked layers are not modified. The agent builds changes against a cloned layer list and commits the transaction after operations complete; a failed image edit does not overwrite the original source layer.

## BYOK providers

- Text planning uses OpenAI-compatible `/chat/completions` endpoints for OpenAI, xAI, OpenRouter, Together AI and Custom, or Gemini `generateContent`.
- Image-to-image edits use OpenAI `/images/edits`, Gemini multimodal `generateContent`, or a compatible Custom `/images/edits` endpoint. Other providers may plan local edits but do not currently have a built-in image-edit adapter.
- Image generation remains on the existing image-generation routing path.

Set the provider key and image model as before. Set **Agent reasoning model** to a text-capable model for that provider; image-generation models are not necessarily chat/reasoning models. When route is Auto, the agent tries configured providers in the user's priority order until planning succeeds. Image edits may fall back to configured OpenAI, Gemini or Custom image-edit providers.

## Key handling and limits

Keys are read from the existing in-memory BYOK provider configuration and sent directly to the chosen provider over HTTPS. This agent does not send keys to KromaVex application endpoints or write them to the project database. Keys are not persisted by this new agent feature; re-enter them after a reload if the app's existing provider settings do not restore them. Provider usage and charges are controlled by the user's provider account.

Model availability, provider CORS policy, model-specific JSON output support, image-edit capabilities, and API prices vary by provider. The app surfaces provider errors and does not claim an edit succeeded when a provider request fails.
