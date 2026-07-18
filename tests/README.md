# tests/

Cross-cutting integration tests live here (e.g. full request/response flows spanning backend + database).

Unit tests are co-located with the code they test instead — e.g. `backend/src/routes/health.test.ts` sits next to `health.ts`. See `AI_MEMORY/CODING_STANDARDS.md`.

## Status
Empty — nothing cross-cutting to test yet at Phase 0. The first candidates will be Phase 1's `POST /items` → processing pipeline → `GET /items` flow.
