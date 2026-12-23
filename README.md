# 🧠 SecondBrain

An AI-powered Second Brain that helps organize, retrieve, and interact with knowledge collected from across the web.

See [Part 11](docs/part11.md) for automatic source links, topic groups and duplicate review in Brain Map.
---

## 🚧 Status

Under Development

---

## 📚 Documentation

See:

- [PDF upload setup and smoke test](docs/pdf-upload.md)
- `AI_MEMORY/PROJECT_STATE.md`
- `AI_MEMORY/ARCHITECTURE.md`
- `BOOK/`

---

## 🗺 Roadmap

See:

`AI_MEMORY/PROJECT_STATE.md`

---

## ⚙ Tech Stack

- **Frontend:** Next.js (React) + Tailwind CSS, installable as a PWA
- **Backend:** Node.js + Fastify
- **Database:** PostgreSQL + `pgvector` (via Supabase)
- **Auth & Storage:** Supabase
- **Background jobs:** BullMQ (Redis-backed)
- **Local AI** — Ollama for embeddings, Qwen for chat and enrichment, whisper.cpp and FFmpeg for audio. The default workflow requires no paid model API key.

See `AI_MEMORY/DECISIONS.md` for the reasoning behind each choice, and `BOOK/Volume_01_Foundation.md` for a plain-language walkthrough.

---

## 📜 License

MIT License

[Part 12.1A · Optional accounts and Mac acceptance](docs/accounts.md)

[Optional Google Sign-In and One Tap](docs/google-signin.md) · Part 12.1B

[Optional GitHub sign-in](docs/github-signin.md) · Part 12.1C.1

[Optional Microsoft sign-in](docs/microsoft-signin.md) · Part 12.1C.2

### Local speech and subtitle export

[Part 13.1](docs/part13-1.md) adds local MP4 and MOV speech previews, SRT export and configurable transcription language. Web uploads support WAV and M4A.
