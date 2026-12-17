# Frontend Part 5 — Saved library chat

Use the development database with existing migrations 0006 through 0008 applied. No new migration is included. Confirm both SEMANTIC_SEARCH_ENABLED and RAG_CHAT_ENABLED are 1 in the project root .env. Check Ollama for embeddinggemma:300m and qwen3:4b. Start Redis and use separate terminals in the repository root.

```bash
LLM_API_KEY= npm run dev:backend
LLM_API_KEY= npm run dev:worker
npm run dev:frontend
```

Open http://localhost:3000 and sign in. The first submitted question creates a session. Enter sends, Shift+Enter inserts a line break. Clear a draft or send it before changing conversations. New chat starts a fresh view and leaves the old session saved. A new session is allocated only when you ask.

| Action | Expected result |
| --- | --- |
| Search for an indexed note, expand it, switch through Filter and Chat, return | Same query and result, no second request |
| Ask about the note and expand its citation | Compare the stored passage with the source |
| Ask a follow-up with “it” | Same chat, supported answer or clarification |
| Reload the active conversation | Its history loads again from the server. A draft stays unsent |
| Try a different authorized test account in a private window | First account’s chats and items are absent |
| Test with chat disabled in development | Message explains missing configuration. History remains accessible if available |

As of Part 6, history lists sessions by latest activity first, 50 at a time. Messages load oldest first in groups of 50. Load through the final page before continuing a long conversation. If sending fails, copy the draft, clear it and check saved chats before retrying. Sessions can be empty after an interrupted first question.

Chat stores the question, result and cited passages in Supabase. Local inference still uses hosted storage. Part 6 adds titles and search. See [history setup](frontend-history.md). Graph, deletion controls and streaming remain future work. [Study guide and diagram](../BOOK/Volume_02_Frontend.md)

## Part 5 repair acceptance

Sign out and sign back in once after installing. Old logins did not set a refresh cookie. Use a development account. In browser storage delete only the sb-web-access cookie, leaving sb-web-refresh in place. Search again. Check that the access cookie returns without a password prompt. Do not share cookie values.

1. Submit a search, expand a row and reload. The query and expanded row should return if the item is still in the results. A typed but unsubmitted query must remain unsent.
2. Start a chat, type a follow-up without sending it and reload. The conversation and draft should return without adding a turn. Long conversations start with the first 50 turns. Use Load next messages for later pages.
3. Check the umbrella and document examples in [the learning chapter](../BOOK/Volume_02_Frontend.md). Try an unrelated note as well.
4. Sign out. Confirm another account cannot see the prior view, drafts or history. Sign out on shared devices. The active view, filters, search text, expanded search IDs, capture mode, note/link and chat drafts, and active conversation ID use tab storage that same-origin scripts can read. Tokens stay in HTTP-only cookies. Tabs with storage disabled work in memory only. Selected files must be reselected.
