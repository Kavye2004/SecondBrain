# Second Brain — Product Requirements Document (PRD)

**Working title:** Second Brain (rename freely once you pick a brand)
**Doc owner:** You
**Status:** Draft v1
**Last updated:** July 16, 2026

> Assumption noted up front: this PRD scopes the product as a **cross-platform web app** (accessible on desktop + mobile browser, installable as a PWA), since that's the fastest path to something usable and matches the "drop anything in, chat with it anywhere" experience shown in the reference reel. If you'd rather build this as a native macOS app (you've already got Swift experience from your desktop-pet project) or a mobile-first app, Section 12 (Tech Stack) includes an alternate path — just say the word and I'll adjust.

---

## 1. Overview

Second Brain is a personal, AI-powered knowledge management system. The user drops in anything they encounter — articles, PDFs, YouTube/Reels/TikTok videos, screenshots, voice notes, raw text — and the system automatically organizes it, understands it, and lets the user **talk to their own knowledge base** instead of manually searching through folders and tags.

The core insight that differentiates this from a normal note app: it's not a filing cabinet, it's a thinking partner. Instead of "save it and hope you find it later," the loop is **capture → understand → connect → converse → create**.

---

## 2. Problem Statement

- People consume huge amounts of content daily (articles, videos, social posts, PDFs, lecture notes) but retain almost none of it in a usable form.
- Bookmarks and screenshots become graveyards — saved once, never revisited.
- Traditional note apps (Notion, Obsidian, Apple Notes) require **manual organization**: folders, tags, linking. This is friction, and friction kills consistency.
- General AI assistants (ChatGPT, Claude web) are stateless per-conversation — they don't remember what you fed them last week, and they can't natively "watch" a video or "read" a saved article as part of an ongoing personal archive.
- There's no single place where a student/professional can dump everything they learn and later ask, in plain language, "what did I save about X?" and get a synthesized answer grounded in their own material.

---

## 3. Goals & Success Metrics

### Product goals
1. Reduce the friction of saving something to near-zero (one tap / one paste / one share-sheet action).
2. Eliminate manual organization — AI tags, categorizes, and links content automatically.
3. Make the knowledge base **conversational** — chat with one item, a tag, a project, or the whole archive.
4. Make retrieval feel like *asking a person who read everything*, not *searching a database*.

### Success metrics (personal-project scale, but worth defining anyway)
| Metric | Target (90 days post-launch) |
|---|---|
| Weekly active capture (items saved/week) | 15+ |
| Time from "see something interesting" to "saved" | < 10 seconds |
| % of saved items later retrieved/referenced via chat | > 30% |
| Chat answer groundedness (answers cite saved sources, not hallucinated) | > 95% |
| Search/chat latency (perceived) | < 3s to first token |

---

## 4. Target Users

**Primary persona — "Learner/Builder" (you):** a student/early-career engineer who consumes a lot of technical + informal content (YouTube tutorials, Reels, docs, PDFs, lecture notes) and wants to retain and re-use it for coursework, projects, and interview prep.

**Secondary persona (if you ever expand beyond personal use):** content creators repurposing saved videos/articles into new content; researchers/professionals consolidating scattered reading.

For MVP, **design for a single user (you)** — auth can be a single hardcoded account or simple email/password, not a full multi-tenant system. Multi-user support is a post-MVP concern (Section 7.4).

---

## 5. Competitive Landscape (brief)

| Product | Strength | Gap this project fills |
|---|---|---|
| Notion | Flexible docs, databases | No native video/audio understanding, manual organization |
| Obsidian | Local-first, powerful linking | Manual tagging/linking, no AI ingestion of video/social content |
| Apple Notes / Google Keep | Fast capture | No AI, no real search beyond text match |
| NotebookLM | Great grounded Q&A over uploaded docs | Not built for continuous daily capture of social/video content |
| ChatGPT/Claude (plain) | Strong reasoning | No persistent personal memory, can't ingest arbitrary saved content as a growing archive |

The gap: **a system that treats "everything you save" as one continuously growing, AI-searchable brain**, with first-class support for short-form video (a huge % of how people learn now) alongside docs and articles.

---

## 6. Core Concept & Value Proposition

> "Drop anything in. Never organize it. Just ask."

Three pillars:
1. **Frictionless capture** — from any device, any content type.
2. **Zero-effort organization** — AI auto-tags, categorizes, summarizes, and embeds everything.
3. **Conversational retrieval** — chat with a single item, a group (tag/project), or the entire brain, with answers grounded in and citing your own saved material.

---

## 7. Scope

### 7.1 MVP (Phase 1 — build this first)
- Manual capture: paste a URL, paste text, upload a file (PDF/image/audio).
- Auto-processing pipeline: extract text (articles), transcribe (audio/video), OCR (images/screenshots).
- AI auto-tagging + auto-summary per item.
- Vector embedding + semantic search across all saved items.
- Chat interface: ask a question, get an answer grounded in retrieved items (RAG), with clickable source citations.
- Simple list/grid view of saved items with tags and search bar.

### 7.2 V2
- Browser extension for 1-click save (webpage, screenshot, highlighted text) without leaving the page.
- YouTube/video URL ingestion with transcript + optional visual frame analysis.
- "Chat by tag" and "Chat by project" — scoped conversations.
- Projects/collections (group items around a goal, e.g. "GATE CSE prep", "Neko app research").
- Mobile share-sheet integration (share a link/video from Instagram/YouTube app directly into Second Brain).

### 7.3 V3 (stretch)
- Visual canvas / infinite board showing connections between items (graph view).
- Auto-generated study guides / flashcards from tagged content (nice synergy with your GATE CSE prep use case).
- Cross-item synthesis: "summarize everything I saved this month about X."
- Live web search blended with personal knowledge base in one chat.

### 7.4 Explicitly out of scope for now
- Multi-user / team collaboration.
- Native mobile apps (PWA is sufficient for MVP+V2).
- Ingesting content directly via platform APIs for Instagram/TikTok (see Risks — most of these require the content owner's own account/API access or manual save; don't build scraping against platform Terms of Service).

---

## 8. Functional Requirements (detailed)

### 8.1 Capture Layer
- **FR-1**: User can paste a URL and the system fetches + extracts the main readable content (article text, title, author, publish date, hero image).
- **FR-2**: User can upload a file: PDF, image (PNG/JPG), audio (MP3/M4A), video (MP4), or plain text.
- **FR-3**: User can paste raw text/notes directly (quick capture, no file).
- **FR-4**: Every captured item gets a unique ID, timestamp, and source-type tag automatically.
- **FR-5 (V2)**: Browser extension captures the current page URL + optional user highlight/screenshot with one click.
- **FR-6 (V2)**: Mobile share-sheet target so links from other apps (YouTube, Instagram, browser) can be shared directly into Second Brain.

### 8.2 Processing & Auto-Organization Layer
- **FR-7**: For articles/web pages — extract clean text (strip ads/nav) using a readability-style parser.
- **FR-8**: For PDFs — extract text (and OCR fallback for scanned PDFs).
- **FR-9**: For images/screenshots — run OCR to extract any text content.
- **FR-10**: For audio/video — transcribe using a speech-to-text model; store transcript alongside original media reference.
- **FR-11**: Every item is sent to an LLM for: (a) a 2-3 sentence summary, (b) 3-6 auto-generated tags, (c) a suggested category/project.
- **FR-12**: Every item's text (original + summary) is embedded into a vector store for semantic search.
- **FR-13**: User can edit/override AI-assigned tags and summaries (AI suggests, never locks).

### 8.3 Retrieval & Chat Layer
- **FR-14**: Global search bar supports semantic search (meaning-based, not just keyword match).
- **FR-15**: Chat interface: user asks a natural-language question; system retrieves top-k relevant items (RAG), sends them as context to the LLM, and returns a grounded answer.
- **FR-16**: Every chat answer shows which saved item(s) it drew from, with a link back to the source.
- **FR-17 (V2)**: User can scope a chat to a specific tag, project, or a manually selected set of items ("chat with just these 3 items").
- **FR-18 (V3)**: Blend personal knowledge base retrieval with live web search in a single chat when the personal archive doesn't have enough context.

### 8.4 Organization / Browse Layer
- **FR-19**: Grid/list view of all items with thumbnail, title, tags, and date.
- **FR-20**: Filter/sort by tag, date, source type, or project.
- **FR-21 (V2)**: "Projects" — user-defined collections that group related items across tags (e.g., a project could pull together items tagged both "AI" and "coursework").

### 8.5 Account & Data
- **FR-22**: Single-user auth for MVP (email/password or magic link).
- **FR-23**: All data (raw files + extracted text + embeddings) belongs to and is exportable by the user (JSON/markdown export) — no lock-in.
- **FR-24**: Delete an item removes its file, extracted text, and vector embedding.

---

## 9. Non-Functional Requirements

- **Performance**: Chat first-token latency under ~3 seconds for typical queries; capture-to-searchable processing under ~60 seconds for a 10-minute video, under ~5 seconds for an article.
- **Reliability**: Failed processing (e.g., transcription failure) should not lose the raw captured item — it should be retryable, not silently dropped.
- **Privacy**: Since this stores everything a person reads/watches/saves, treat it as sensitive personal data by default — encrypt at rest, don't log raw content unnecessarily, and never use the user's saved data to train external models.
- **Cost control**: LLM + transcription API calls cost money per item — build with per-item cost tracking in mind and cap/monitor usage (embedding + summarization on every save adds up fast at scale).
- **Portability**: No vendor lock-in on data — user can always export everything.
- **Offline graceful degradation**: Browsing previously-loaded items should work even with a flaky connection (PWA caching); capture/chat require connectivity.

---

## 10. System Architecture (high level)

```
┌─────────────┐      ┌──────────────────┐      ┌───────────────────┐
│  Frontend    │─────▶│   API Backend     │─────▶│  Processing Queue  │
│ (Web/PWA)    │      │ (auth, CRUD,      │      │  (async workers)   │
│              │◀─────│  chat orchestr.)  │◀─────│                    │
└─────────────┘      └──────────────────┘      └───────────────────┘
                              │                          │
                 ┌────────────┼────────────┐      ┌──────┴───────┐
                 ▼            ▼            ▼      ▼              ▼
          ┌───────────┐ ┌───────────┐ ┌────────┐ ┌─────────┐ ┌──────────┐
          │ Postgres  │ │ Vector DB │ │ Object │ │Transcribe│ │  LLM API │
          │ (metadata)│ │(embeddings)│ │ Storage│ │ Service  │ │(chat/tag)│
          └───────────┘ └───────────┘ └────────┘ └─────────┘ └──────────┘
```

**Flow for a new capture:**
1. Frontend sends URL/file/text to backend → backend creates a record (status: "processing") → enqueues a job.
2. A worker extracts content (readability parser / OCR / transcription depending on type).
3. Worker calls the LLM to generate summary + tags, then generates an embedding for the extracted text.
4. Worker writes extracted text + summary + tags to Postgres, and the embedding to the vector DB.
5. Record status flips to "ready"; frontend updates live (poll or websocket).

**Flow for a chat query:**
1. User's question is embedded and used to query the vector DB for top-k relevant items (optionally scoped to a tag/project).
2. Retrieved item texts/summaries are assembled into a context window and sent to the LLM along with the user's question and chat history.
3. LLM response is streamed back with source citations attached to the retrieved item IDs.

---

## 11. Data Model (simplified)

**Item**
- id, user_id, source_type (article/pdf/video/audio/image/text), source_url (nullable), raw_file_ref, title, extracted_text, summary, tags[], project_id (nullable), created_at, status (processing/ready/failed)

**Embedding**
- id, item_id, vector, chunk_index (for long items split into chunks), chunk_text

**Project**
- id, user_id, name, description, created_at

**Tag**
- id, user_id, name (tags can be simple strings on Item rather than a separate table for MVP — normalize later if needed)

**ChatSession**
- id, user_id, scope (all / tag / project / item_ids[]), created_at

**ChatMessage**
- id, session_id, role (user/assistant), content, cited_item_ids[], created_at

---

## 12. Tech Stack Recommendation

Given your existing experience (JavaScript, Python/OpenCV, some Swift):

**Recommended path — Web app (fastest to a usable MVP):**
- **Frontend**: Next.js (React) + Tailwind CSS — you already have JS/React-adjacent experience from your game projects.
- **Backend**: Node.js (Fastify/Express) *or* Python (FastAPI) — FastAPI pairs nicely if you lean on Python for the transcription/OCR pipeline (you've already used Python for CNN/OpenCV work).
- **Database**: PostgreSQL for metadata; **pgvector** extension for embeddings (avoids standing up a separate vector DB for MVP — Supabase gives you Postgres + pgvector + auth + storage in one place, which is a strong shortcut for a solo project).
- **Object storage**: Supabase Storage or S3-compatible bucket for raw files.
- **Transcription**: Whisper (via API or self-hosted) for audio/video.
- **Text extraction**: a readability-style library (e.g., Mozilla Readability) for web articles; a PDF text-extraction library + OCR fallback for scanned PDFs/images.
- **LLM**: Claude or GPT API for summarization, tagging, and the chat/RAG layer.
- **Background jobs**: a simple queue (e.g., BullMQ if Node, or Celery/RQ if Python) to handle processing asynchronously so captures feel instant even though processing takes time.
- **Deployment**: Vercel (frontend) + Supabase (DB/auth/storage) + a small worker service (Railway/Render/Fly.io) for the processing queue.

**Alternate path — Native macOS app:** since you already built a Swift/macOS desktop pet, you *could* build this as a native Mac app using SwiftUI + Core Data/SQLite locally, calling the same backend APIs (LLM, transcription, embeddings) but keeping the UI native. This trades cross-device access (no phone/browser access) for a snappier, more "yours" desktop experience. Worth considering only if this is meant to live alongside Neko as a companion tool rather than a standalone product.

---

## 13. Sample API Design

```
POST   /items                → create item (url | file | text)
GET    /items                → list items (filter by tag/project/source_type)
GET    /items/:id            → item detail
PATCH  /items/:id            → edit tags/summary/project
DELETE /items/:id            → delete item + embedding + file

POST   /chat/sessions        → create chat session (scope: all/tag/project/items)
POST   /chat/sessions/:id/messages → send message, stream response

GET    /projects             → list projects
POST   /projects             → create project

GET    /search?q=...&tag=... → semantic search
```

---

## 14. Key User Flows

**Flow A — Quick capture while browsing**
1. User sees an interesting article/video.
2. Pastes URL into Second Brain (or uses browser extension in V2).
3. Sees "processing..." status; within ~30-60s the item is tagged and summarized automatically.
4. User optionally tweaks tags, moves on.

**Flow B — Ask a question**
1. User opens chat, types "what did I save about transformers/attention mechanisms?"
2. System retrieves relevant items (could span a PDF, a YouTube video transcript, and a note).
3. Answer is synthesized with citations back to each source.
4. User clicks a citation to jump to the original item.

**Flow C — Study prep (fits your GATE CSE prep use case)**
1. User creates a "GATE CSE" project.
2. Over weeks, saves lecture videos, PDFs, and quick notes, tagging them into that project.
3. Before an exam, opens a project-scoped chat: "quiz me on OS scheduling algorithms from what I saved" — answer is grounded only in that project's material.

---

## 15. UI/UX Guidelines

- Capture should be the fastest action in the whole app — a single persistent "+" input (paste anything, drop a file) always visible.
- Processing status should be visible but non-blocking (user can keep capturing while earlier items process).
- Chat should visually distinguish AI-generated text from cited source snippets, and every citation should be clickable.
- Default view: recent items first, with a search bar prominent at the top — avoid deep folder nesting; lean on tags/search over manual hierarchy.
- Keep tag editing lightweight (inline chips, autocomplete from existing tags) so overriding AI suggestions never feels like a chore.

---

## 16. Roadmap & Milestones

| Phase | Scope | Rough effort |
|---|---|---|
| Phase 0 | Project setup, auth, DB schema, basic item CRUD | 1 week |
| Phase 1 (MVP) | Capture (URL/text/file) → processing pipeline → tagging/summary → semantic search → basic chat with citations | 3-4 weeks |
| Phase 2 | Browser extension, video/YouTube ingestion, chat scoping (tag/project), projects | 2-3 weeks |
| Phase 3 | Mobile share-sheet/PWA polish, graph/canvas view, study-guide generation | 3-4 weeks |
| Phase 4 | Cost/perf optimization, blended live-web + personal search | ongoing |

---

## 17. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| LLM/transcription API costs scale with usage | Track cost per item; cap summary/embedding size; consider cheaper models for tagging vs. chat |
| Scraping Instagram/TikTok/YouTube content directly may violate platform Terms of Service | Favor user-initiated capture (share-sheet, manual URL paste, browser extension on a page the user is already viewing) over automated scraping; only ingest what the user explicitly submits |
| Transcription/OCR accuracy on noisy audio or handwriting | Always keep the raw file so users can manually review/correct; don't treat auto-transcripts as ground truth |
| Vector search returning irrelevant context → hallucinated chat answers | Always show citations; tune top-k and similarity thresholds; let user say "that's wrong" to flag bad retrieval |
| Scope creep (canvas view, flashcards, etc. before MVP is solid) | Stick to the phased roadmap; resist building V2/V3 features until Phase 1 is actually used weekly |

---

## 18. Privacy & Security Considerations

- Treat saved content as private by default; no public sharing features in MVP.
- Encrypt stored files and database at rest where the hosting provider supports it.
- Don't send user content to any third-party LLM/transcription provider that trains on submitted data by default — check provider data-usage terms.
- Provide a clear "export everything" and "delete my account and all data" path from day one, even as a single-user project — good habit and easy to add early vs. retrofit later.

---

## 19. Out of Scope (for now)

- Team/multi-user collaboration and sharing.
- Native iOS/Android apps.
- Direct platform-API ingestion from Instagram/TikTok (manual/share-sheet capture only).
- Monetization/billing.

---

## 20. Open Questions

1. Web app, native macOS app, or both? (See Section 12 — affects stack choice significantly.)
2. Self-host the LLM/transcription pipeline or use hosted APIs (Claude/GPT + Whisper API)? Hosted is faster to ship; self-hosted is cheaper at scale but more infra work.
3. Is this purely for personal use, or do you want it shareable/deployable for others eventually? (Affects whether to build multi-tenant auth now vs. later.)
4. Do you want tight integration with your existing GATE CSE prep workflow (e.g., auto-generated quizzes from tagged study material) as an early feature, or keep MVP generic first?

---

## Appendix: Glossary

- **RAG (Retrieval-Augmented Generation)**: retrieving relevant saved content and feeding it to an LLM as context so its answer is grounded in real, cited sources instead of relying purely on the model's training data.
- **Embedding**: a numeric vector representation of text that captures meaning, used to find semantically similar content via vector search.
- **Vector DB**: a database optimized for storing and searching embeddings by similarity (e.g., pgvector, Pinecone, Chroma).
- **OCR (Optical Character Recognition)**: extracting text from images/screenshots.