# Frontend Part 4 · Semantic search

The library opens in Filter mode. This mode applies literal text, type and exact tag filters instantly. Switching to Semantic search preserves those filters for your return. Search uses all ready indexed items the account can access. Saving a new item returns to the unfiltered library.

The Next.js server action reads the same HTTP-only session as uploads and calls the authenticated Fastify GET /search endpoint. The browser submits through POST. The backend receives query text in its URL, so review request logging before production use. No new database schema, model, paid key or package is required.

The backend returns up to ten nearest items by default. Rank indicates relative similarity. Even unrelated queries can return rows. Excerpts show the opening text, which may differ from the most relevant passage. Expand a result to read the current library copy. Results missing from that copy show a preview only. Refresh in Filter mode to fetch newly added items. Switching to Filter or Chat preserves the current question, results and expanded rows in memory. A same-tab reload or home navigation restores the query. A submitted search runs once on first display to refresh results. Signing out clears the tab state. Editing or clearing dismisses previous results. An in-flight server request may still finish.

## Live acceptance

Use the [existing local search setup](semantic-search.md) with the development database and migration 0006 already in place. Check the actual root .env for SEMANTIC_SEARCH_ENABLED=1 and start Redis, Ollama, the worker, backend and frontend. Run npm test, npm run typecheck, npm run lint -w frontend and npm run build from the repository root.

1. Sign in. Save “My spare umbrella is in the entryway closet. Bluebird 482.” Wait for processing to finish. Verify that the Filter field finds Bluebird and that type and tag filters still work.
2. Switch to Semantic search. Typing alone should produce no request. Press Enter on “Where do I keep extra gear for wet weather?” Check the ranked matches for the note and expand it. Confirm your query stays out of the browser address bar.
3. Clear a pending search and check that late results stay hidden. Switch to Filter and check the previous filters. Click the logo to reload. Check File selection and the account menu.
4. Use a separate private browser window with a second authorized account. Search for the same note and check that Bluebird 482 is absent. An email allowlist may block that account entirely. Keep access controls intact.
5. If the note is missing, check worker logs and embedding availability. See the linked guide for optional per-user backfill. The UI does not trigger indexing or change credentials.
