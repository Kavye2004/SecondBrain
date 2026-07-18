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

## 1.8 — What's Next

Database connection: create a real Supabase project, write the first SQL migration (the `pgvector` extension plus the `Item` table from `DATABASE_SCHEMA.md`), and wire `@supabase/supabase-js` into `backend/`. That unlocks the first real endpoints: `POST /items` and `GET /items`.
