# Training Hub

A general-purpose, Bengali-first training and learning hub. Trainers can prepare sessions on any subject; learners can independently discover resources.

## Run locally
`npm install`
`npm run dev`

## Build and validate
`npm run typecheck`
`npm test`
`npm run build`

## Principles
- No mandatory account, backend, paid API or AI service.
- Session drafts, bookmarks and progress stay in this browser.
- Bengali and English interface; Noto Sans Bengali; no Devanagari font.
- Resource verification status is explicit. User-provided and draft content is not presented as verified.

See [AGENT_INSTRUCTIONS.md](./AGENT_INSTRUCTIONS.md) and [docs/architecture.md](./docs/architecture.md).

## Current capabilities
- Create and edit sessions for any subject, with objectives and editable agendas.
- Attach resources from the catalogue and open Trainer Presentation View.
- Print a session handout or export a share copy (private trainer notes are excluded from the share copy).
- Add URL-based resources locally; they are labelled **User provided**, not verified.
- Search indexed resources in Bengali and English, filter by subject/type, and bookmark locally.
- Installable PWA shell with service-worker caching of the app entry, manifest and icon. External learning materials are not guaranteed offline.

## Local data
Sessions, custom resources and bookmarks are stored in this browser. They do not sync to other devices. Export session backups before clearing browser data.

## Deployment
The repository is connected to Vercel and the current main-branch build is deployed at [training-hub-krishi-ai-team.vercel.app](https://training-hub-krishi-ai-team.vercel.app). No custom domain is configured yet. The latest Vercel build completed successfully; verify install/offline behaviour on target phones before relying on it in a live session.
