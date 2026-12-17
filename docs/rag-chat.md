# Single-turn RAG chat with citations

`POST /chat` accepts `{"question":"Where is my extra gear for wet weather?"}` with the signed-in user's bearer token. It returns a JSON answer, status, and citations. The backend reuses semantic-search ranking, retrieves up to five owner-scoped passages, and asks local Ollama to answer from them. Each citation includes a saved item ID and the passage used. The server validates every model-supplied citation label against the retrieved passages. Read the passage to verify that it supports the answer.

The first version uses one bounded passage of up to 1,200 characters per item. Cosine similarity starts with a cutoff of 0.35. This is a starting value for the tested model and fixtures, with coverage limited by the existing index. If strong evidence is absent, the response has status `insufficient_context` and an empty citation list. A malformed model answer is HTTP 502. A disabled feature or unavailable embedding, model, or database is HTTP 503. Saved sessions and behaviour commands are now available. See [the chat UI guide](frontend-chat.md). Streaming remains future work.

## Mac setup

1. Apply [migration 0007](../database/migrations/0007_rag_chat_sources.sql) to the **development** Supabase project after 0006.
2. Open Ollama. Run `ollama pull qwen3:4b` and check `ollama list` for both `qwen3:4b` and `embeddinggemma:300m`.
3. In the existing repo-root `.env`, set `SEMANTIC_SEARCH_ENABLED=1` and `RAG_CHAT_ENABLED=1`. Leave `LLM_API_KEY` empty.
4. From the repository root, run `npm test && npm run typecheck && npm run build`. Restart the backend with `npm run start --workspace=backend`. Ollama can take longer on the first request while it loads the model.

The chat endpoint reads already-indexed items, so the saved umbrella note from the semantic-search milestone works immediately. Keep the worker and Redis running if you need to capture and index a new test note. If the note is ready but missing from search, use the [search backfill](semantic-search.md).

## Test with both users

From the repo root, run the bundled script using the development account that saved the umbrella note. Enter that account's password at the hidden prompt.

```bash
/bin/bash "$HOME/Downloads/SecondBrain-RAG-Chat/smoke-rag-chat.sh" test_user@gmail.com owner
```

The script signs in with the development project configured in `.env` and prints the answer and citations. Expect the **entryway closet**, a citation to the umbrella note, and a pass for an unrelated question.

Then test with your second account. The smoke fixture assumes that account has no similar note.

```bash
/bin/bash "$HOME/Downloads/SecondBrain-RAG-Chat/smoke-rag-chat.sh" test_user2@gmail.com other
```

Expect `insufficient_context` and no citations. If the backend has an `AUTH_ALLOWED_EMAIL` gate, use the two-user development configuration used for the semantic-search test. The script never prints the sign-in token.

## Definition questions

Ask “What is a Markov decision process?” in a fresh saved chat and inspect the cited passage. Matching terms can now be located beyond the initial excerpt in ready items. The backend scans owner-scoped pages locally within a time budget. It sends only selected windows to the existing local model. See [Volume 05, section 5.16](../BOOK/Volume_05_AI_Pipeline.md) for limitations.
