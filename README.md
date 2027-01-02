## Part 18.2 · Editable flashcards

Create editable flashcards from passages and timestamped transcripts. To enable private decks, check Supabase for migration 0030. The offline sample works without a database. [Guide](docs/part18-2.md)

## Part 18.1 · Source-linked quizzes

Open a ready source and choose Take quiz. Complete the missing words, compare each answer with its original sentence and retry only the items you missed. The quiz uses the text already open in the reader. [Guide](docs/part18-1.md)

## Part 17.3 · Mobile controls and large libraries

Share to Library keeps Save disabled until you add valid content. Library folders, gallery views and Quick open now show results in pages. Use Ctrl/⌘ K to search the full catalog. [Guide](docs/part17-3.md)

## Part 17.2 · Mobile sharing

Use New item → Share to Library to paste a link, save a passage with its source, or choose a file. On supported Android installations, send content from another app directly to the review screen. [Guide](docs/part17-2.md)

## Part 17.1 · Browser Clipper

Use SecondBrain Clipper in desktop Chrome to review a page link, selected passage or visible screenshot before saving it to the signed-in workspace. Start with the local app on port 3000. [Guide](docs/part17-1.md)

## Part 16.2 · Answer modes and recall practice

Choose Auto, Direct or Teach for the next send in Chat. Use Practise recall to hide and reveal a cited answer. No new database setup is required after 16.1. [Guide](docs/part16-2.md)

## Part 16.1 · Behaviour Engine · Reply style

In Chat, choose how detailed replies should be and whether to use paragraphs or bullets. Try a choice once or save it for your account. [Guide](docs/part16-1.md)

## Part 15.11 · Data export and portability

Open Settings → Export data for a portable ZIP with JSON and Markdown. Choose whether to include original uploads, embeddings and recoverable Trash. Keep these unencrypted copies private. [Guide](docs/part15-11.md)

## Part 15.10 · Duplicate review

Use Workspace → Duplicates to compare extracted text and similar items. Keep both or move one copy to recoverable Trash. Run the preflight before applying migration 0027. [Guide](docs/part15-10.md)

## Part 15.9 · Library Trash

Move Library items to Trash, use Undo or restore later from the sidebar. Original uploads stay in private Storage until permanent deletion. Install 0026 after checking the preflight. [Guide](docs/part15-9.md)

## Part 15.8.1 · Drop a chat into a message

Open the receiving conversation or New chat. Drop a Recent chat inside the message box to insert its @title. Continue typing and press Ask when ready. On mobile, choose ⋯ → Insert in message. Earlier entries below describe previous releases. [Guide](docs/part15-8-1.md)

## Part 15.8 · Combine chats

Drag a saved conversation onto another or onto New chat. On a phone use ⋯ → Use as context. Review the linked chats and optionally accept an editable title. Migration 0024 enables saving links. Earlier sections are historical. [Guide](docs/part15-8.md)

## Part 15.7 · Drag into Collections

On desktop drag a Library item or saved chat over Collections. Pause on a collapsed sidebar to expand it. Drop on a collection or choose New collection and confirm its name. Undo removes just the new membership. On touch devices use ⋯ → Collections. Migration 0023 enables safe Undo. Earlier entries below are historical. [Guide](docs/part15-7.md)

## Part 15.6 · Manual summaries and tags

Use Library → ⋯ → Edit metadata on any saved source. Edited fields stay protected from future AI updates. Use Restore auto to preview the latest suggestion and save to accept it. Install migration 0022 after checking Supabase. Earlier entries below are release history. [Guide](docs/part15-6.md)

## Part 15.5 · Collections

Collections group files and saved chats across projects. Add the same entry to several collections without moving it. Use the sidebar or choose Collections in a three-dot menu. Apply 0021 after the read-only check. Earlier releases below are historical. [Guide](docs/part15-5.md)

## Part 15.0.1 · Sidebar Files and project explorer

Files now expands in the wider navigation sidebar. Use New project for a root folder and the folder-plus icon on any row to add a child. Part 15.0.1 includes the Part 15 changes for checkouts still on 14.4. Earlier instructions are historical. [Guide](docs/part15-0-1.md)

## Part 15 · Projects and subprojects

[Install, apply 0020 and test nested projects](docs/part15.md). Projects organize Library files and saved chats. Choose one folder or its whole branch for search and questions. Older release instructions below are historical.

## Part 14.4 · References and comparison evidence

Open **Library → a ready source → Study this source → References**. Find exact quotes and DOI candidates on device. Review and approve a public DOI or title for an optional Crossref lookup. [Install, test and publish Part 14.4](docs/part14-4.md). Previous release instructions below are historical.

## Part 14.3 · Chapter notes and deeper explanations

Open a ready Library file and choose **Study this source → Chapter notes**. Read linked excerpts, export a section or ask local Qwen for a lesson and recall question. The Passages view keeps text search. [Install, test and wrap Part 14.3](docs/part14-3.md). Earlier installation commands are historical.

## Part 14.2.1 · Chat and workspace controls

Chat opens a blank conversation. Recent in the sidebar lists pinned and saved threads. Search can find questions, answers or titles. Connections has an independent visibility toggle. [Guide](docs/part14-2-1.md)

## Part 14.2 · Selected-source chat

[Install and verify the cumulative 14.2 update](docs/part14-2.md). [Nested projects roadmap and prototype](docs/part15-projects.md). Previous release commands below are historical.

## Part 14.1 · Study one saved source

[Install, test and wrap 14.1](docs/part14-1.md) on the merged 13.2E project. Study links back to saved text and video cues. Earlier installers below are historical.

## Part 13.2E · Signature

Use the [current installation, phone test and Git guide](docs/part13-2e.md). Earlier release instructions below are historical. No new migration follows 0019.

## Part 13.2D.1 · Daybreak

Start with [the Daybreak Mac guide](docs/daybreak.md). This supersedes the older download and publishing instructions below.

## Part 13.2D · Mobile startup and workspace actions

[Install, test and publish the integrated 13.2D release](docs/part13-2d.md). Start with the read-only database check. This release includes video, saved chat and item actions, on-demand reading, a collapsible sidebar, and light and dark themes. Legacy installation steps below are historical.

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

## Part 13.2 · Video uploads

Upload short spoken MP4 or MOV clips and jump to a line in the transcript. See [video setup](docs/part13-2.md).
