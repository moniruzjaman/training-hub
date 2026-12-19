# Architecture

Training Hub is a static-first React/Vite PWA foundation. Content is authored as JSON; the learner search runs in the browser. Trainer sessions are stored in localStorage and can be exported/imported as JSON. No account or backend is required.

## Boundaries
- A session references resource IDs; it does not duplicate resource bodies.
- Resource review status is displayed. Starter records are Draft.
- Local notes and session data are not synced or published.
- External resource URLs are opened only when supplied and verified.
- Future offline caching must be tested per resource before claiming availability.

## Next
Move session persistence to IndexedDB if attachment volume grows; add robust JSON schema validation, resource import and service-worker caching with explicit cache indicators.
