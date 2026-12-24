# Training Hub

A general-purpose, Bengali-first training and learning hub. Trainers can prepare sessions on any subject; learners can independently discover resources.

## Run locally
`npm install`
`npm run dev`

Optional — Python file processing (server-side slide rendering):
`cd server && pip install -r requirements.txt && python app.py` (needs `libreoffice` on PATH).
While this service runs, uploaded PDF/PowerPoint files are processed by Python
(python-pptx + LibreOffice + PyMuPDF) into presentation slides; see [server/README.md](./server/README.md).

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

## Training Hub 2.0 work in progress

The feature branch `feat/training-hub-2-blueprint-phase1` adds a local-first Lesson Studio connected to session authoring. Trainers can create lessons with learning outcomes, explanatory content, required key takeaways, practical activities, optional multiple-choice knowledge checks, source details, and browser-native read-aloud. Linked lesson content is included in participant session links; local file binaries remain device-local. The feature is under review and is not part of production until merged.

See [Training Hub 2.0 blueprint](./docs/TRAINING_HUB_2.0_BLUEPRINT.md).

## Current capabilities
- Create and edit sessions for any subject, with objectives and editable agendas.
- Attach resources from the catalogue and open Trainer Presentation View.
- Upload previous PDF and `.pptx` training materials; preview PDFs and navigate PowerPoint slides in-browser. When the optional Python service runs, files are processed server-side (python-pptx + LibreOffice + PyMuPDF) into slide images with titles and speaker notes, and participants can open those slides from a session link.
- Print a session handout or copy a participant-ready session URL; private trainer notes are excluded.
- Add URL-based resources locally; they are labelled **User provided**, not verified.
- Search indexed resources in Bengali and English, filter by subject/type, and bookmark locally.
- Installable PWA shell with service-worker caching of the app entry, manifest and icon. External learning materials are not guaranteed offline.

## Local data
Sessions, custom resources and bookmarks are stored in this browser. How uploaded attachments are handled depends on the optional Python file-processing service:

- **Python service running (recommended for presentations):** PDF and `.pptx` uploads are sent to `server/app.py`, which converts them server-side into slide images (25 MB per file). The original file stays on the server, the presentation view shows the Python-rendered slides plus python-pptx-extracted titles and speaker notes, and participants who open the session link can view those slides as long as the service is reachable.
- **Python service not running:** trainer-uploaded PDF and `.pptx` attachments are stored locally in IndexedDB on that device (25 MB per file) and rendered in-browser; PDFs preview in the presentation view and `.pptx` decks render as navigable slides via the browser renderer. Attachments do not sync to other devices.

Save legacy `.ppt` files as `.pptx` before upload (the Python service also accepts legacy `.ppt` directly through its API). Participant links include attachment details; with the Python service running they also deliver the processed slides, otherwise share files separately through an accessible cloud URL. JSON session backups do not include uploaded file binaries.

## Deployment
The repository is connected to Vercel and the current main-branch build is deployed at [training-hub-krishi-ai-team.vercel.app](https://training-hub-krishi-ai-team.vercel.app). No custom domain is configured yet. The latest Vercel build completed successfully; verify install/offline behaviour on target phones before relying on it in a live session. The Vercel deploy is the static app only: the optional Python file-processing service is not hosted there, so on that deployment uploads use the local in-browser path unless you also host `server/` somewhere reachable and route `/api` to it.
