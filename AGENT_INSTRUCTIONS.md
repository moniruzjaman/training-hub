# Agent instructions

Build a general-purpose training platform, not an agriculture-only application.

## Product modes
- **Trainer:** create a session for any topic, define objectives/audience/date/duration, build and reorder agenda, attach resources, add activities and assessments, preview and export.
- **Learner:** search and browse all indexed resources independently of sessions; filter by subject, type and language; bookmark resources and track local progress.

## Constraints
- Work only in this repository.
- React + TypeScript + Vite; static JSON; browser-local persistence.
- No mandatory login, Firebase, paid API, cloud DB or AI API.
- Bengali-first, bilingual, responsive and low-bandwidth. Use Noto Sans Bengali. Never load Devanagari fonts.
- Do not fabricate sources or mark content Verified without source review.
- Never expose private farmer, nursery-owner, staff or operational records.
- Scores/badges are not official certification.
- Do not claim external content is offline unless tested.

## Delivery sequence
1. Stage A: working landing page, trainer/learner modes, dynamic session builder, content search, local save/export/import, CI and security checks.
2. Stage B: agenda/resource/activities/assessment workflow and session presentation.
3. Stage C: subject catalogue, filters, bookmarks and verified resource integrations.
4. Stage D: quizzes, feedback and progress.
5. Stage E: mobile/desktop, accessibility, offline, privacy and link validation.

Report changed files, actual commands/tests, routes tested, search checks, source review, privacy findings and remaining risks. Never claim unexecuted checks passed.
