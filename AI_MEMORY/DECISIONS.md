# DECISIONS.md — Second Brain

> Every architectural, technical, or implementation decision, logged permanently. Never delete an entry — if a decision is reversed, add a new entry that supersedes it and link back.

---

### Decision #1 — Status: **PROPOSED, needs confirmation**
**Decision:** Build as a web app (Next.js + PWA) for MVP rather than a native macOS app.
**Reason:** Cross-device access (desktop + mobile browser) with a single codebase; fastest path to a usable MVP.
**Alternatives considered:** Native SwiftUI app (leverages existing Swift experience from the Neko desktop-pet project).
**Tradeoffs:** Loses native desktop polish and offline-first feel; gains reach across devices without separate builds.
**Open:** This is PRD Section 20, Question 1 — needs an explicit answer before Phase 0 scaffolding begins.

---

### Decision #2 — Status: **PROPOSED, needs confirmation**
**Decision:** Use PostgreSQL with the `pgvector` extension for embeddings, instead of a standalone vector database.
**Reason:** One database to operate instead of two; Supabase bundles Postgres + pgvector + auth + storage, which is a large shortcut for a solo project.
**Alternatives considered:** Pinecone, Weaviate, Chroma (dedicated vector DBs).
**Tradeoffs:** pgvector is less specialized/scalable at very large volumes than a dedicated vector DB, but that ceiling is far beyond personal-project scale.

---

### Decision #3 — Status: **PROPOSED, needs confirmation**
**Decision:** Use hosted APIs (Claude/GPT for chat+tagging, Whisper API for transcription) rather than self-hosting models.
**Reason:** Far faster to ship an MVP; no GPU/infra management.
**Alternatives considered:** Self-hosted Whisper, local LLM inference.
**Tradeoffs:** Ongoing per-call API cost instead of upfront infra complexity — acceptable at personal-project usage volume; revisit if usage scales up.

---

### Decision #4 — Status: **PROPOSED, needs confirmation**
**Decision:** Use Supabase as the combined Postgres + Auth + Object Storage provider.
**Reason:** Reduces infrastructure setup to almost nothing for a solo developer; all three pieces (DB, auth, file storage) come from one provider with one dashboard.
**Alternatives considered:** Separate Postgres host + S3 bucket + custom auth (e.g., NextAuth/Clerk).
**Tradeoffs:** Some vendor lock-in — mitigated by the PRD's explicit data-export requirement (FR-23), which keeps the user's data portable regardless of provider.

---

*(Add new entries below as real decisions are made during Phase 0 onward. Every entry should follow the same format: Decision, Reason, Alternatives Considered, Tradeoffs, Status.)*
