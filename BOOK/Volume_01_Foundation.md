# Volume 01 — Foundation

> Status: **in progress**. This volume covers project setup and tooling. Section 1.1 below is the first entry.

---

## 1.1 — The Decision Gate: Why We Stopped Before Writing Code

**Date:** July 18, 2026

Before any scaffolding or code, the PRD (`PRD/second-brain-app-PRD.md`, Section 20) left four questions open, and `AI_MEMORY/DECISIONS.md` had four decisions marked `PROPOSED, needs confirmation`. The reasoning for stopping here rather than picking defaults silently: some of these choices are expensive to reverse. Swapping a database library later is a refactor; swapping "web app" for "native macOS app" after three weeks of Next.js code is a rewrite. The cost of asking first is one round-trip; the cost of guessing wrong is the whole MVP.

This section records *why* each confirmed choice was made — not just *what* was chosen (that's `DECISIONS.md`'s job).

---

## 1.2 — Platform: Web App (Next.js + PWA) vs. Native macOS App

**Confirmed:** Web app.

**The tradeoff, explained:** A native macOS app (SwiftUI) would run only on one machine's desktop. A web app, deployed once, is reachable from a phone browser, a laptop, a friend's computer — anywhere with a URL. For a tool whose entire premise is "capture anything, from anywhere, the moment you see it" (PRD Section 6), reachability matters more than native polish.

**What "PWA" means, briefly:** A Progressive Web App is a website that can be "installed" — it gets an icon on your home screen/dock, opens in its own window without browser chrome, and can cache pages for offline viewing. It's not a separate codebase; it's a web app with a manifest file and a service worker layered on top. That gives most of the "feels like an app" experience without maintaining an iOS build, an Android build, and a macOS build separately.

**What this ruled out:** Xcode, SwiftUI, Core Data — despite the PRD noting the user's prior Swift experience from a desktop-pet project. That experience isn't wasted, just not needed for *this* decision; Section 12 of the PRD leaves native macOS as a possible companion-app path later if Second Brain ever wants to live alongside that project specifically.

---

## 1.3 — Backend Language: Node.js (Fastify) vs. Python (FastAPI)

**Confirmed:** Node.js, using the Fastify framework.

**The tradeoff, explained:** The PRD's own Section 12 presented this as a genuine either/or — Python was the natural pull because the AI processing pipeline (OCR, transcription) has historically leaned on Python libraries, and the PRD notes the user's prior Python/OpenCV experience. But Decision #3 (confirmed alongside this one) already commits the AI pipeline to *hosted APIs* — Whisper via API, Claude/GPT via API — rather than locally-run Python models. Once transcription and tagging happen over HTTP instead of in-process, the language-affinity argument for Python mostly disappears, and the argument for Node.js (same language as the Next.js frontend, one less context-switch for a solo developer) wins.

**Why Fastify over Express:** Express is more widely known, but Fastify has schema-based request validation built in and is meaningfully faster on I/O-heavy routes — relevant here because file uploads (PDFs, images, audio) and streamed chat responses (Section 8.3, FR-15) are exactly the kind of routes this app is built around.

---

## 1.4 — Database & Infra: Supabase (Postgres + pgvector + Auth + Storage)

**Confirmed:** Supabase as the single infra provider.

**What an "embedding" and a "vector database" actually are, briefly** (since this project's whole retrieval layer depends on the concept): an embedding is a list of numbers — a vector — produced by a model, positioned so that texts with similar *meaning* end up close together in that numeric space, even if they don't share any of the same words. "Chat with your saved knowledge" (PRD Section 8.3) works by turning the user's question into one of these vectors, then finding which saved items' vectors are nearest to it — that's semantic search. A vector database is just a database with an index optimized for "find the nearest points" instead of "find exact matches."

**Why pgvector instead of a dedicated vector database (Pinecone, Weaviate, Chroma):** `pgvector` is a Postgres extension — it adds vector columns and nearest-neighbor search *to the same Postgres database* that's already storing everything else (items, tags, projects, chat history). That means one database to run, one connection string, one backup strategy, instead of keeping a relational database and a separate vector store in sync. At personal-project scale, the performance ceiling of pgvector is nowhere close to being a real constraint.

**Why Supabase specifically:** it bundles that Postgres+pgvector database with authentication and file storage in one hosted service. For a solo developer, this collapses three infrastructure decisions (database host, auth provider, file storage) into one dashboard and one set of credentials. The tradeoff is some vendor lock-in, which the PRD already mitigates by requiring a full data-export feature (FR-23) regardless of provider.

---

## 1.5 — Confirmed Stack Summary

| Layer | Choice | Decision # |
|---|---|---|
| Frontend | Next.js + Tailwind CSS, PWA | #1 |
| Backend | Node.js + Fastify | #5 |
| Database | PostgreSQL + pgvector | #2 |
| Auth & Storage | Supabase | #4 |
| Background jobs | BullMQ (Redis-backed) | follows from #5 |
| AI (chat/tagging) | Claude/GPT API (hosted) | #3 |
| Transcription | Whisper API (hosted) | #3 |
| Scope | Single-user MVP, generic (no exam-prep-specific features yet) | #6, #7 |

---

## 1.7 — Scaffolding the Repo

**Date:** July 18, 2026

With the stack confirmed, this section covers turning it into an actual runnable repo: four packages (`frontend`, `backend`, `worker`, `shared`) linked together, installable with one command, that build and test cleanly.

### What a monorepo and "workspaces" actually are

A monorepo is just multiple packages living in one repository instead of one-repo-per-service. The reason that matters here: `shared/` holds TypeScript types (like `Item`) that both `frontend/` and `backend/` need to agree on. Without workspaces, keeping those in sync would mean publishing `shared/` to a package registry and bumping a version number every time it changes — a lot of ceremony for a solo project. `npm workspaces` (built into npm itself, no extra tool) instead symlinks `shared/` directly into the other packages' `node_modules`, so `import { Item } from "@second-brain/shared"` just works, and editing `shared/src/types/item.ts` is instantly visible everywhere it's used — no publish step. That's Decision #8.

### What got built

- **`shared/`** — TypeScript interfaces for all five entities already defined in `DATABASE_SCHEMA.md` (`Item`, `Project`, `Embedding`, `ChatSession`, `ChatMessage`), even though only `Item` will exist as a real table until later phases. Writing the types now, while the shape is fresh from the schema doc, is cheap; inventing them ad hoc later, package by package, invites drift.
- **`backend/`** — A Fastify server with one real route, `GET /health`, plus the error-handling convention the whole API will follow: every error response comes back as `{ error: { code, message } }` rather than each route inventing its own shape. Established once, now, on the *only* route, it's free — retrofitting it after ten routes exist would not be.
- **`frontend/`** — A Next.js app (via `create-next-app`, then trimmed of default branding) with a PWA manifest, showing a plain placeholder page. No capture UI yet — that's explicitly Phase 1 work.
- **`worker/`** — Dependencies installed (BullMQ, ioredis, pino) and a placeholder entry point that logs and exits cleanly. Deliberately *not* connecting to Redis yet, since there are no jobs to process — a package that pretends to run a queue system with nothing in it would be misleading, not useful.

### Three real bugs, caught before they shipped

Worth recording, because this is what "test before handing off" actually looks like in practice, not just a slogan:

1. **A type error TypeScript strict mode caught immediately:** Fastify's error handler received a parameter TypeScript inferred as `unknown` rather than the expected error type, until it was explicitly annotated as `FastifyError`. This is exactly what `"strict": true` in `tsconfig.base.json` is for — it refuses to let code silently assume the shape of a value.
2. **A test that hung forever:** the first version of `backend/src/index.ts` started a real server as a side effect of being imported — fine when running the app, but the test file also imports it to get `buildServer`, which meant every test run silently launched a live server that never exited. The fix was a one-line guard (`if (process.env.NODE_ENV !== "test")`) plus actually setting `NODE_ENV=test` in the test script — the guard alone did nothing until the environment variable was actually set where it mattered.
3. **A build failure caused by an external network dependency:** `next/font/google` fetches font files from Google at build time. That's invisible in normal development (most machines can just reach Google), but it means the production build silently depends on being able to reach `fonts.googleapis.com` — which fails in restricted network environments, and is one more thing that can break a deploy for no code-related reason. Dropped in favor of a plain system font stack.

### Confirming it actually works

Before handing this off: `npm install` at the root, `npm run typecheck --workspaces` (all four packages clean), `npm run test --workspace=backend` (2/2 passing), `npm run build --workspace=frontend` (production build succeeds), and a live smoke test — actually starting the Fastify server and `curl`-ing both `/health` (200) and a made-up route (404, in the `{ error: { code, message } }` shape). "It typechecks" and "it actually runs and responds correctly" are different claims; both were checked.

## 1.8 — Connecting to a Database: Supabase, Migrations, and pgvector

**Date:** July 19, 2026

With the scaffold running, this section covers the first real database work: one migration file, a backend client, and a way to check the connection actually works — before building anything that depends on it.

### What a "migration" actually is

A migration is just a SQL file that changes the database schema, checked into the repo like any other code, numbered so they apply in order (`0001_...`, `0002_...`, and so on). The alternative — clicking around a database GUI to create tables by hand — works fine for one developer on one machine, until that developer needs a second machine, a teammate, or a production database that has to end up with the exact same schema as the one on their laptop. A migration file is the difference between "the schema is a fact about *this* database" and "the schema is a fact recorded in git, that any database can be brought up to match." `database/README.md` documents the convention: additive, forward-only, one file per change — never edit a migration that might already be applied somewhere; write a new one instead.

### What's actually in migration 0001

Two extensions and one table. `pgcrypto` is enabled for `gen_random_uuid()`, used as the default for every row's `id`. `vector` — pgvector, from Decision #2 — is enabled even though no column uses it yet; the `embedding` table that will need it doesn't exist until later, but enabling an extension is a one-line, zero-risk operation, so it happens once here instead of needing a second "just enable an extension" migration later. The `item` table itself is a direct translation of the entity already drafted in `DATABASE_SCHEMA.md` — the migration doesn't invent new shape, it just makes the draft real.

One deliberate gap: `user_id` is nullable. There's no auth system yet (Decision #6 defers it), so a `not null` constraint here would just be a constraint nothing enforces — worse than no constraint, because it looks like protection that isn't there. It's a plain, honest, unenforced column until Supabase Auth actually gets wired in.

### Why a service-role client, and why that's dangerous if misplaced

Supabase gives out two kinds of API keys: an `anon` key, meant to be public, restricted by Row Level Security policies; and a `service_role` key, which bypasses RLS entirely and can read or write anything. `backend/src/db/supabase.ts` uses the service-role key, because the backend is a trusted server process, not a browser tab that could leak the key to anyone who opens dev tools. This is exactly why `ARCHITECTURE.md` Section 2 draws a hard line — "no direct database or LLM API calls from `frontend/`, always go through the backend API" — and why `CODING_STANDARDS.md`'s Security Standards rule exists: this specific key must never reach anywhere a browser can read it.

### Confirming a connection actually works, without a live database in hand

There's no way to actually apply this migration or test a live connection from this session — that requires a real Supabase project, which only the project owner can create. So the verification split into two halves: what's checkable without credentials, and what isn't.

**Checkable now:** `backend/src/db/verify-connection.ts` was written and run against an environment with no `.env` present. It failed — correctly — with a clear, specific error message (missing credentials, pointing at `.env.example`) instead of a confusing stack trace from deep inside the Supabase client library. `npm install`, `npm run typecheck --workspaces`, `npm run test --workspace=backend` (still 2/2 — the new files don't touch anything the existing tests cover), and `npm run build --workspace=backend` all ran clean with the new files added. The `.gitignore` fix was checked the same way the code was: a scratch `git add` confirmed `.env.example` gets tracked while `.env`/`.env.local`/`.env.production` stay ignored.

**Not checkable until the user runs it themselves:** whether `npm run verify:db --workspace=backend` actually reports a successful connection and a real `item` table. That depends on a Supabase project existing, real credentials in `.env`, and the migration having actually been applied — three things only possible outside this sandbox. This is the same "typechecks vs. actually runs correctly" distinction Section 1.7 drew for the scaffold — it applies here too, and this half of it is still open until confirmed.

### A documentation lesson, recorded honestly

While preparing this step, two claims from the July 18 changelog entry turned out not to match the actual delivered files: `.env.example` didn't exist, and the `.gitignore` fix it described wasn't actually present. Both are now genuinely fixed (see `CHANGELOG.md`), but the more useful takeaway is procedural: a changelog entry is a claim, not a guarantee. The fix going forward is what Section 1.7 already modeled — check the actual file, don't just trust the note that says it's there.

### Addendum (July 19, 2026) — the bug that only a real terminal could catch

Section 1.7 drew a line between "typechecks and builds cleanly" and "actually runs correctly," and flagged that the second half was still open until confirmed on a real machine. It stayed open for exactly one more day: the first time this project's commands ran somewhere other than a sandbox, `npm run verify:db --workspace=backend` failed — not because the Supabase project or the migration were wrong, but because `verify-connection.ts` couldn't find `.env` at all.

The cause was `import "dotenv/config"`, which loads `.env` from a path relative to `process.cwd()`. That's an assumption that quietly held in every sandbox check this project had run so far, because the sandbox always ran commands from the repo root. It broke the moment a real npm workspace command ran the way workspace commands actually run: `npm run verify:db --workspace=backend` sets `backend/` as the working directory for that script, not the repo root — so `dotenv/config` went looking for `backend/.env`, which has never existed, instead of the real file one level up. The fix resolves the root `.env` path from the script's own file location instead of trusting the working directory, and, because `supabase.ts` reads its credentials the moment it's imported, the fix also had to change that import from static to dynamic — otherwise the module would still load (and still throw) a beat before the fix's own `.env` loading ever ran.

Worth sitting with why the sandbox never caught this: every validation this project has run before now — typecheck, build, the health test, even `verify:db`'s own "fails cleanly with no `.env`" check — was run from the repo root by construction, because that's how a sandbox conversation naturally works. The bug was invisible to every check that mattered *except* the one thing no sandbox can simulate: a real developer, in a real terminal, running the exact command this project actually tells people to run. That's the entire reason this project's workflow (`.meta/CLAUDE_WORKFLOW.md`) insists on real terminal output before calling any step confirmed, rather than treating a clean sandbox run as good enough — this is what that rule is for.

## 1.9 — Writing Decisions Down Properly: The ADR System

**Date:** July 19, 2026

`AI_MEMORY/DECISIONS.md` has been doing real work since before any code
existed — nine entries by this point, each a paragraph: what was decided,
why, what else was considered, what it costs. That format is fast to write
and easy to scan chronologically, which is exactly right for logging a
decision the moment it's made. It's also, deliberately, shallow — a
paragraph doesn't have room for a full accounting of every alternative that
was genuinely on the table, or for tracing out what a decision quietly
forecloses two phases from now.

Some of the decisions already logged there deserved more room than a
paragraph. Node vs. Python for the backend, the monorepo structure, the
choice to build API-first before any UI existed — these aren't decisions a
future reader (or a future session with no memory of this one) should have
to take on faith. So this step adds `adr/`: one file per decision, using
the format popularized by Michael Nygard's original ADR proposal — Context,
Problem, Decision, Alternatives Considered (each one actually argued, not
just named), Consequences, Tradeoffs, Related ADRs, References.

### What changed, and what didn't

`AI_MEMORY/DECISIONS.md` keeps doing exactly what it's always done — it's
still where a new decision gets logged first, still a paragraph, still
chronological. Nothing about it changed except two small cross-reference
lines (Decisions #5 and #8 now point to the fuller ADRs that expand on
them) and one new entry, #10, explaining the relationship between the two
systems so it doesn't quietly become two sources of truth pulling apart
from each other over time. Seven ADRs were written this step, formalizing
decisions that were already made and already implemented, not new
decisions: the monorepo (`0001`), the API-first rule that's been governing
`frontend/`'s boundaries since `ARCHITECTURE.md` was written (`0002`),
Fastify (`0003`), Next.js (`0004`), TypeScript everywhere (`0005`), npm
workspaces (`0006`) — and, a little recursively, the documentation system
itself (`0007`), which is the methodology this very paragraph is an example
of.

### Why bother writing up a decision that's already made and already working

It's tempting to treat this as busywork — the code already exists, the
decision already happened, why spend a whole document re-explaining
something already true? The answer is the same one `.meta/CLAUDE_WORKFLOW.md`
gives for the rest of this project's documentation discipline: nothing
about this project's process assumes a future session remembers anything.
A one-line "we use Fastify" in `ARCHITECTURE.md` tells a future reader
*what*; it doesn't tell them that Express was the obvious default and got
passed over on purpose, for a specific, checkable reason. Without that
written down, the natural failure mode is someone (human or AI) eventually
"fixing" the non-obvious choice back to the obvious one, having no way to
know it wasn't an oversight.

### A structural note worth naming

Writing ADR-0001 (monorepo) and ADR-0006 (npm workspaces) as two separate
documents instead of one, when `DECISIONS.md`'s Decision #8 covered both in
a single paragraph, was itself a small decision worth being explicit about:
*that* a monorepo makes sense is a different question, with different
alternatives, from *which tool* links the packages inside it. Splitting
them makes each one easier to reconsider independently later — if npm
workspaces ever stopped being the right tool, that wouldn't call the
monorepo decision into question at all, and keeping them as separate files
makes that obvious rather than something a reader has to untangle from one
merged paragraph.

## 1.10 — What's Next

Once the migration from Section 1.8 is applied and `verify:db` confirms a
real connection: build the first real endpoints, `POST /items` and
`GET /items` (text-only — no URL/file ingestion yet, that's Phase 1 per PRD
Section 16), completing Phase 0's "basic item CRUD" requirement.
