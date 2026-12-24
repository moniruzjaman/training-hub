# Training Hub 2.0 — Universal Training & Learning Platform

**Status:** Product and technical blueprint  
**Branch:** feat/training-hub-2-blueprint-phase1  
**Baseline:** Existing React + TypeScript + Vite application  
**Release rule:** Keep production unchanged until a reviewed pull request is merged.

## 1. Vision

Training Hub is a reusable workspace for preparing, delivering, and evaluating practical learning sessions on **any topic**. It must support a one-hour classroom session, field demonstration, self-paced learner, or institutional programme.

It is not agriculture-only and not merely a timetable. It connects:

**Prepare → Learn → Observe → Practise → Assess → Apply → Reflect**

A trainer starts with a topic and audience, then builds a usable session with outcomes, timed agenda, lesson material, visual/audio support, activities, checks for understanding, and a participant handout. A learner can discover and study resources without joining a trainer-created session.

## 2. Principles and guardrails

1. Topic agnostic: subject collections are discovery aids, never constraints.
2. Bengali-first and bilingual: Bangla is the default; English is supported. Use Noto Sans Bengali or system fallback. Never load Devanagari/Hindi fonts.
3. Free-first: no paid APIs, paid AI endpoints, paid media generation, or mandatory subscription dependencies. Prefer browser-native features and static hosting.
4. No mandatory account: core authoring, presenting, reading, and local progress work without login.
5. Local-first privacy: drafts, notes, bookmarks, and learner progress remain on-device unless deliberately exported or shared.
6. Honest sharing: a URL must not imply device-local files were uploaded. Shared links contain only explicitly serializable content.
7. Source integrity: never invent references. Content remains Draft until reviewed; Verified requires a real source, review date, reviewer, and scope.
8. Accessible and low-bandwidth: keyboard support, visible focus, semantic controls, responsive layouts, text alternatives, and graceful offline behaviour.
9. No false credentials: quizzes, completion indicators, and badges are learning records, not official certification.
10. No sensitive operational data: never put private farmer, nursery-owner, staff, or other personal operational records into public learning content.

## 3. Users and jobs

### Trainer / facilitator
- Start from a blank topic or reusable template.
- Define audience, outcomes, duration, language, venue, and delivery mode.
- Build a timed agenda and link lessons/resources to segments.
- Prepare explanations, examples, visuals, narration, takeaways, activities, and assessments.
- Present from phone, tablet, or desktop.
- Share a participant-safe version and export/print a handout or session plan.
- Reuse and revise previous sessions.

### Learner / participant
- Browse resources without a session invitation.
- Filter by subject, type, language, level, and estimated time.
- Read, listen, watch, practise, and self-check.
- Bookmark content and continue local progress on the same device.
- Open a shared session without seeing private trainer notes.

### Training coordinator (later)
- Maintain approved catalogues and templates.
- Plan cohorts, record attendance, review feedback, and export aggregate reports.
- Use explicit permissions and retention rules before shared participant data is introduced.

## 4. Information architecture

1. **Home** — recent work, start a session, explore the library.
2. **Trainer Studio** — session builder, lesson editor, resource attachment, presentation, exports.
3. **Learning Centre** — independent catalogue, bookmarks, local progress.
4. **My Learning / My Work** — saved sessions, progress, import/export, storage controls.
5. **Library Manager** — add/import resources, edit metadata, review status, source provenance.

Attendance, cohort administration, and institutional analytics are later opt-in capabilities, not prerequisites for core use.

## 5. Learning content model

Use a flexible hierarchy:
- Programme (optional grouping)
- Course (learning pathway)
- Module (topic/stage)
- Lesson (primary teachable unit)
- Learning block (content inside a lesson)
- Activity / Assessment (practice and evidence)
- Resource (reusable source or media)
- Training session (delivery plan referencing lessons/resources)

A lesson supports these block types:
- Explanation / rich text
- Key takeaways
- Image or diagram with caption and alt text
- Audio narration or read-aloud text
- Video or external link
- Demonstration / step sequence
- Case study / scenario
- Individual or group activity
- Knowledge check / quiz
- Reflection / application task
- Reference / source note

A lesson remains saveable if it contains only text and takeaways. Media and assessments are optional.

## 6. Lesson learning journey

Recommended lesson structure:
1. Before you begin: context, prerequisites, estimated time.
2. Learning outcomes: observable actions or knowledge.
3. Understand: concise explanation and examples.
4. Observe: image, diagram, demonstration, or worked example where available.
5. Practise: task, decision, simulation, or discussion.
6. Check: short knowledge check with feedback.
7. Take away: 3–7 key takeaways.
8. Apply and reflect: action to try and reflection prompt.
9. Sources: traceable references and review status.

Distinguish authored lesson content from linked external material. Never claim external media is offline unless cached and tested.

## 7. Session authoring and delivery

### Session setup
Title, subject, description, audience, language, date, duration, venue, delivery mode, 1–5 measurable outcomes, optional template, and private trainer notes.

### Agenda
Reorderable segments with title, duration, type, and linked lesson/activity. Show total agenda time against planned duration. Breaks and discussions are first-class items.

### Presentation
- Dedicated participant/presentation view with full-screen support.
- Previous/next controls, progress indicator, and keyboard navigation.
- Live elapsed/remaining timer.
- Private trainer notes never enter participant exports.
- Mobile controls must not cover learning content.
- Validate shared/imported data defensively.

### Outputs
- Print-friendly session plan.
- Participant handout / lesson outline.
- Versioned JSON backup for editable local work.
- Shareable URL only for bounded, safe payloads; show size and local-attachment warnings.
- Later: downloadable self-contained learning package, only after offline verification.

## 8. Audio, visuals, and attachments

### Audio
Phase 1 uses browser-native SpeechSynthesis for lesson text and takeaways, with play/pause/stop and supported voice/rate controls. Prefer a Bengali voice when available; otherwise explain device/browser limitations. Do not describe read-aloud as a generated audio file.

### Visuals
Support user-supplied images/diagrams with captions and alt text. Keep media optional and lazy-loaded. Prefer authentic, source-backed visuals.

### Attachments
Current browser-local files remain on that device. The optional Python processor is a separately hosted service and is not automatically available on static Vercel hosting. Participant links must not imply local PDF/PPTX files are available to others. Clearly show storage location and provide export/print alternatives.

## 9. Resource library and provenance

Resource metadata: stable ID, title and optional Bangla title, summary, subject, topics, keywords, audience, level, language, content type, estimated time, content URL/package reference, source title/URL, review status, reviewer, review date, version, and review notes.

Rules:
- Starter records remain Draft.
- User links remain User provided until checked.
- Broken sources are flagged, not silently replaced.
- Search includes Bangla and English metadata.
- Imports are schema-validated and previewed before saving.
- Verified status requires evidence of actual source review.

## 10. Assessment and feedback

Formative assessment types: single/multiple choice, true/false, ordering, matching, short answer, and scenario decision. Questions may include rationale and source notes. Show feedback after submission and allow retry. Scores remain local and are not certification.

Session evaluation can include confidence, usefulness, and free-text feedback. Anonymous by default when exported. Avoid identity/contact collection unless a future approved institutional workflow needs it.

Shared attendance, cohort records, and multi-device reporting require a shared data store and privacy/access controls; they are outside the local-first Phase 1 scope.

## 11. Data architecture

Keep React + TypeScript + Vite, static JSON, and browser storage.

Core entities:
- TrainingSession: metadata, outcomes, agenda, lesson references, private notes, attachment metadata.
- Course: title, description, subject, level, language, lesson IDs, outcomes.
- Module: title, description, order, lesson IDs.
- Lesson: title, summary, outcomes, estimated time, ordered blocks, source IDs, status, revision metadata.
- LearningBlock: discriminated union for text, takeaway, image, audio, video, steps, activity, quiz, reflection, reference.
- Resource: reusable catalogue metadata and provenance.
- Assessment: questions, choices, answer key, explanations, scoring rule.
- LearnerProgress: local status, last position, completion date, attempts.
- Bookmark: resource/lesson ID and created date.
- ReviewRecord: reviewer, date, decision, scope, notes.

Storage:
- localStorage for small settings and bookmarks.
- IndexedDB for larger lesson drafts, attachments, and progress as the app grows.
- Versioned exports; validate and migrate on import.
- No cloud database or mandatory account in Phase 1.
- Consider optional free-tier shared storage only after privacy, ownership, backup, and cost limits are documented.

## 12. Suggested code boundaries

Adapt existing code incrementally; do not rewrite the app in one pass:
- src/features/sessions — session model, editor, agenda, presentation, exports.
- src/features/lessons — lesson schema, editor, reader, block renderers.
- src/features/library — catalogue, search, import, provenance/review.
- src/features/assessment — quiz renderer, scoring, feedback.
- src/features/progress — local progress and bookmarks.
- src/lib/storage — versioned persistence, IndexedDB adapters, migrations.
- src/lib/audio — browser read-aloud and voice capability detection.
- content — reviewed static course/lesson/resource data.
- docs — architecture, data dictionary, content standards, test plan.

## 13. Initial collections and potential integrations

Collections are curated entry points, not hard-coded application categories:
- Crop Health and IPM
- Pesticide Stewardship
- Soil and Fertilizer
- Bangladesh GAP
- Nursery Management
- Communication and Facilitation
- Digital Skills and General Learning
- Farmer Self-Learning
- Media and Reference Library

Potential project integrations, only after checking licence, accuracy, provenance, and deployment:
- moniruzjaman/cro-health-intelligence — crop health learning materials.
- moniruzjaman/AgriChem-Guide-Pest-Control-Database — pesticide stewardship references.
- moniruzjaman/diagnosis_game — scenario-based practice.
- moniruzjaman/nursery-guidelines-2008 — nursery learning content.
- moniruzjaman/krishi-ai — optional agricultural reference/assistance.

Link or import reviewed content; do not copy whole applications. Every imported item needs a stable source URL and review state.

## 14. Delivery roadmap

### Phase 0 — Stabilise
- Confirm build, typecheck, tests, CI, and deployed baseline.
- Document attachment/share limitations and storage behaviour.
- Add schema validation for imported backups.
- Verify mobile, presentation, and offline shell.

### Phase 1 — Training-ready lesson experience
- Add versioned lesson and learning-block types.
- Allow trainers to create any-topic lessons and attach them to sessions.
- Add lesson reader/presentation with outcomes, explanation, takeaways, and source panel.
- Add browser-native read-aloud with capability handling.
- Add reusable activity and short knowledge-check blocks.
- Add participant-safe preview and print/export.
- Clearly label browser-local attachments.
- Seed only generic Draft templates; do not fabricate subject content or citations.

### Phase 2 — Learning Centre
- Course/module/lesson navigation and independent browsing.
- Bilingual search and filters.
- Bookmarks and local progress.
- Import preview, schema validation, review workflow.
- IndexedDB migration for larger content.

### Phase 3 — Assessment and evaluation
- Reusable question bank and quiz builder.
- Formative checks with feedback and retry.
- Session feedback and exportable summary.
- Accessible local reports.

### Phase 4 — Training operations
- Optional cohorts, participant roster, QR attendance, schedules, completion records.
- Consent, access, retention, export, and deletion policies before shared data.
- No official certification claims without authorised process.

### Phase 5 — Verified knowledge ecosystem
- Curated pathways and reviewed repository integrations.
- Source freshness checks and review queue.
- Downloadable offline packages with real verification.
- Optional institutional sync only if justified and approved.

## 15. Non-functional requirements

- Responsive from small Android phones to desktop projectors.
- Keyboard accessible with semantic headings, labels, focus states, reduced-motion support.
- Bengali glyphs render correctly; no Hindi/Devanagari font dependencies.
- Low-bandwidth; no large mandatory media or autoplay.
- Core authoring and reading degrade gracefully offline.
- No secrets or private notes in public share URLs.
- Validate imported JSON, URLs, file types, file sizes, and share payload size.
- Explain local storage and provide export/clear controls; analytics off by default.
- Test schema, search, import, share sanitisation, agenda calculations, and assessment scoring.

## 16. Phase 1 acceptance criteria

1. A trainer can create a session on a topic absent from the starter catalogue.
2. A trainer can create a lesson and attach it to that session.
3. Lesson supports outcomes, text, takeaways, practical activity, short check, and source metadata.
4. Lesson is readable/presentable on phone and desktop without obstructed controls.
5. Read-aloud works where SpeechSynthesis is available and explains limitations otherwise.
6. Participant preview excludes private trainer notes and local-only file bytes.
7. Print/export is usable without private notes.
8. Import rejects malformed/incompatible backups without partially overwriting local data.
9. Existing session creation, search, bookmarks, presentation, and QR/share do not regress.
10. Typecheck, tests, production build, and CI pass. Browser/device checks are reported only if actually run.

## 17. Release governance

- Work on feature branches and review through pull requests.
- Keep current production unchanged until review and merge.
- Use existing GitHub Actions; add no paid build services.
- Include changed files, test evidence, limitations, and rollback path in release notes.
- Passing software QA does not make learning content Verified.

## 18. Immediate implementation sequence

1. Add lesson domain model and versioned storage with tests.
2. Add lesson editor reachable from session editor.
3. Add lesson reader/presentation and print view.
4. Add takeaways and browser-native read-aloud.
5. Add activity and formative-check blocks.
6. Harden share/attachment messaging and backup import validation.
7. Run tests, typecheck, build, inspect CI, and create a draft PR.
