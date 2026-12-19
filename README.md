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
- Upload previous PDF and `.pptx` training materials; preview PDFs and navigate PowerPoint slides in-browser.
- Print a session handout or copy a participant-ready session URL; private trainer notes are excluded.
- Add URL-based resources locally; they are labelled **User provided**, not verified.
- Search indexed resources in Bengali and English, filter by subject/type, and bookmark locally.
- Installable PWA shell with service-worker caching of the app entry, manifest and icon. External learning materials are not guaranteed offline.

## Local data
Sessions, custom resources and bookmarks are stored in this browser. Trainer-uploaded PDF and `.pptx` attachments are stored locally in IndexedDB on that device (25 MB per file). PDFs preview in the presentation view; `.pptx` decks render as navigable slides. Save legacy `.ppt` files as `.pptx` before upload. Attachments do not sync to other devices. Participant links include attachment details, not file bytes; share files separately through an accessible cloud URL if participants need to open them on their own devices. JSON session backups do not include uploaded file binaries.

## Deployment
The repository is connected to Vercel and the current main-branch build is deployed at [training-hub-krishi-ai-team.vercel.app](https://training-hub-krishi-ai-team.vercel.app). No custom domain is configured yet. The latest Vercel build completed successfully; verify install/offline behaviour on target phones before relying on it in a live session.
