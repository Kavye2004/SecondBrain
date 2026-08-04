# CODING_STANDARDS.md — Second Brain

> Project conventions. These are starting defaults — refine them as real code gets written, but don't let them drift silently; update this file whenever a convention changes.

## Naming Conventions
- Files: `kebab-case` for components/modules (e.g., `item-card.tsx`), `PascalCase` for the exported component/class itself.
- Variables/functions: `camelCase`. Constants that never change: `UPPER_SNAKE_CASE`.
- Database tables/columns: `snake_case`.
- API routes: plural nouns, `kebab-case` if multi-word (e.g., `/chat-sessions`).

## Folder Conventions
*(Updated July 18, 2026 to match the confirmed structure in `AI_MEMORY/ARCHITECTURE.md` Section 2 — supersedes the earlier `src/frontend`/`src/backend` draft.)*
- `frontend/` — UI only (Next.js). No direct database or LLM API calls from here; always go through the backend API.
- `backend/` — Fastify routing, services, data access, each in their own subfolder (don't mix routing logic and business logic in one file). No queue/worker logic here — that lives in `worker/`.
- `worker/` — BullMQ background workers (extraction, OCR, transcription, tagging, embedding). Never called synchronously from `backend/`; always enqueued.
- `database/` — SQL migrations and seed scripts.
- `shared/` — TypeScript types/interfaces used by more than one of `frontend/`, `backend/`, `worker/`.
- `tests/` — cross-cutting integration tests; unit tests are co-located with the code they test (see Component Structure below).
- `scripts/`, `assets/` — dev/ops scripts and static assets not served by the frontend build.
- `AI_MEMORY/` — this assistant's working memory (this file and its siblings). Not the same as `docs/`.
- `docs/` — reserved for human-facing/product documentation, kept separate from `AI_MEMORY/`.
- `BOOK/` — the STEPS.md textbook, split into volumes once it exceeds ~5000 lines.

## Import Order
1. External packages
2. Internal absolute imports (e.g., `@/lib/...`)
3. Relative imports
4. Types
(blank line between each group)

## Component Structure (frontend)
- One component per file.
- Props typed explicitly (no `any`).
- Co-locate a component's styles/tests with the component, not in a parallel mirrored tree.

## Error Handling Rules
- Never swallow an error silently. Every catch block either handles the error meaningfully or re-throws with added context.
- API layer returns consistent error shapes: `{ error: { code, message } }`.
- User-facing errors are human-readable; internal errors are logged with full stack traces, not shown to the user.

## Logging Rules
- No `console.log` left in committed code — use a real logger with levels (debug/info/warn/error).
- Never log raw user content (captured articles/transcripts) at anything above debug level — this is personal data (see PRD Section 18, Privacy).

## TypeScript Rules (if using TS)
- `strict: true` in `tsconfig.json` from day one — retrofitting strict mode later is much more painful.
- No `any` without a comment explaining why it's unavoidable.

## Input Validation
*(Added July 20, 2026, first data-touching endpoint.)* Use Fastify's built-in JSON Schema route validation (the `schema.body` route option) rather than a separate library (zod/joi/etc.) — no new dependency, and Fastify's schema compiler (ajv) is already part of the framework (Decision #5). Reach for a dedicated validation library only if a real need for cross-field or async validation shows up that route schemas can't express. See Decision #11.

## Testability / Dependency Injection
*(Added July 20, 2026.)* Any backend code that touches the database follows a three-layer split so it can be unit-tested without live infrastructure — CODING_STANDARDS' own Testing Standards (below) and `CLAUDE_WORKFLOW.md` Section 10 both require the automated suite not depend on a live DB:
- `db/<feature>.ts` — data access. Exports a narrow repository **interface** (only the operations that feature actually needs, not the full Supabase client surface) plus the real, Supabase-backed implementation. The real implementation imports `db/supabase.ts` **dynamically inside each method**, not statically at the top of the file — this keeps merely importing the module graph (which happens every time the server or test suite loads) from tripping `supabase.ts`'s import-time env-var check. That check should only run right before an actual DB call.
- `services/<feature>.ts` — business logic. Exported functions take the repository as an optional parameter, defaulting to the real one, so tests can pass a fake.
- `routes/<feature>.ts` — thin Fastify routing. Exported as a plugin taking an optional second `deps` argument (defaulting to the real service functions) so route-level tests can exercise schema validation and status/response mapping with fake services, without a live DB either.
See `backend/src/db/items.ts` / `services/items.ts` / `routes/items.ts` for the reference implementation, and `ARCHITECTURE.md` Section 10 (repository pattern).

## Testing Standards
- Every backend endpoint gets at least one happy-path test and one failure-path test before being marked "done" in `TASK_CONTEXT.md`.
- Processing pipeline steps (extraction, tagging, embedding) should be testable in isolation with mocked AI calls — don't require a live API key to run the test suite.

## Security Standards
- Secrets only ever in environment variables, never committed. `.env.example` documents required keys without real values.
- Validate and sanitize all user input at the API boundary before it touches the database or gets sent to an LLM.

## Performance Guidelines
- Processing (extraction/transcription/tagging/embedding) always happens in the background queue, never inline in a request handler — captures must feel instant to the user regardless of processing time.
