# CODING_STANDARDS.md — Second Brain

> Project conventions. These are starting defaults — refine them as real code gets written, but don't let them drift silently; update this file whenever a convention changes.

## Naming Conventions
- Files: `kebab-case` for components/modules (e.g., `item-card.tsx`), `PascalCase` for the exported component/class itself.
- Variables/functions: `camelCase`. Constants that never change: `UPPER_SNAKE_CASE`.
- Database tables/columns: `snake_case`.
- API routes: plural nouns, `kebab-case` if multi-word (e.g., `/chat-sessions`).

## Folder Conventions
- `src/frontend/` — UI only. No direct database or LLM API calls from here; always go through the backend API.
- `src/backend/` — routing, services, data access, background workers, each in their own subfolder (don't mix routing logic and business logic in one file).
- `docs/` — the mandatory memory files (this file and its siblings).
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

## Testing Standards
- Every backend endpoint gets at least one happy-path test and one failure-path test before being marked "done" in `TASK_CONTEXT.md`.
- Processing pipeline steps (extraction, tagging, embedding) should be testable in isolation with mocked AI calls — don't require a live API key to run the test suite.

## Security Standards
- Secrets only ever in environment variables, never committed. `.env.example` documents required keys without real values.
- Validate and sanitize all user input at the API boundary before it touches the database or gets sent to an LLM.

## Performance Guidelines
- Processing (extraction/transcription/tagging/embedding) always happens in the background queue, never inline in a request handler — captures must feel instant to the user regardless of processing time.
