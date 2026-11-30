# Local semantic search

The authenticated `GET /search?q=...` endpoint ranks saved text by meaning. It returns up to 10 results by default, or 1–20 with `limit`. Each result contains its item ID, title, source type, excerpt, and cosine similarity. The API searches ready items owned by the signed-in user.

Ollama on `127.0.0.1:11434` embeds queries and extracted text using `embeddinggemma:300m`. The worker indexes new text, articles, PDFs, images, and audio when they have extracted text. This first version indexes the opening 3,500 UTF-16 code units of each item, with model truncation for unusually token-dense input. The vector is stored in your existing Supabase project. Use the same model version for indexing and querying.

## Development setup on macOS

1. Apply [migration 0006](../database/migrations/0006_semantic_search.sql) in your **development** Supabase project after migration 0005.
2. Install [Ollama for macOS](https://ollama.com/download/mac) and open Ollama. Run `ollama pull embeddinggemma:300m` in Terminal.
3. Add `SEMANTIC_SEARCH_ENABLED=1` to the repository root `.env`. For this local-only smoke test, start the worker with `LLM_API_KEY=` as shown below.
4. From the repository root, run `npm test && npm run typecheck && npm run build`. Stop the old backend and worker. Keep Redis and Ollama running.

In separate terminals, from the repository:

```bash
LLM_API_KEY= npm run start --workspace=worker
```

```bash
npm run start --workspace=backend
```

## Live smoke test

Use a fresh development access token in `SB_ACCESS_TOKEN` from the usual Supabase development login flow. Save a synthetic note and record its UUID.

```bash
search_capture=$(curl -fsS \
  -H @<(printf 'Authorization: Bearer %s\n' "$SB_ACCESS_TOKEN") \
  -H 'Content-Type: application/json' \
  -d '{"source_type":"text","text":"I keep a spare umbrella in the entryway closet for rainy mornings."}' \
  http://127.0.0.1:4000/items) &&
search_item_id=$(printf '%s' "$search_capture" |
  node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).id') &&
printf 'Captured item %s\n' "$search_item_id"
```

After the worker logs completion, search using a paraphrase:

```bash
curl -fsSG \
  -H @<(printf 'Authorization: Bearer %s\n' "$SB_ACCESS_TOKEN") \
  --data-urlencode 'q=Where is my extra gear for wet weather?' \
  --data-urlencode 'limit=20' http://127.0.0.1:4000/search
```

Confirm the expected UUID and umbrella excerpt appear. Repeat with a second development test user's token and confirm the first user's UUID is absent. If the backend uses the optional single-user `AUTH_ALLOWED_EMAIL` gate, a different email is rejected at authentication. The isolated integration test also checks the search path with two valid authenticated users.

## Index existing items

Run this from the repository root after the build. Use the UUID shown under **Authentication → Users** for the development user whose saved items you want to index.

```bash
npm run backfill:search --workspace=worker -- "YOUR_SUPABASE_USER_UUID"
```

The backfill skips unchanged items. If Ollama was down when an item was captured, that item can still become ready. Once Ollama is available, rerun backfill to make it searchable.
