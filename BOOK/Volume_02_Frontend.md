# Volume 02 — Frontend

## 2.1 What the user sees

The library combines a capture form with three ways to use saved material. Imagine a note that reads “I keep my spare umbrella inside the entryway closet.”

| Tool | Example | What happens |
| --- | --- | --- |
| Filter | umbrella | The browser checks loaded titles, text, links, summaries and tags. A selected tag requires an exact match. |
| Semantic search | gear for wet weather | The server sends the question to Fastify. Local embeddings rank indexed items by meaning. |
| Chat | Where is the spare umbrella? | The backend retrieves evidence and tries to answer with references. A saved conversation can be reopened. |

The composer accepts notes, links and files. The worker processes new items asynchronously. An item can appear in the library before indexing succeeds. If search misses a ready item, inspect the worker and [indexing guide](../docs/semantic-search.md).

## 2.2 The bug that explains React state

Part 4 used a conditional expression to render either the filter or the search component. Switching to Filter removed SemanticSearch from the React tree. React discarded its state, including the query and results. The next visit mounted a new instance.

Part 5 changes the mode in Shelf and keeps Search and Chat mounted under hidden containers. The same component instance retains its query, pending request, result list and expanded details. Returning does not send another embedding request. A response arriving while the panel is hidden can still populate that panel. The search revision counter prevents a cleared or edited query from displaying an older response.

The Part 5 repair also restores the active view on a same-tab reload. Clear resets search. Signing out removes the authenticated workspace. A session-derived React key remounts the workspace when a newly rendered session changes. There is no search history in localStorage. Hidden elements still exist in the DOM, so hiding a panel provides no access control.

## 2.3 From a question to a saved answer

```mermaid
flowchart TD
    A["Submit question"] --> B{"Active conversation?"}
    B -->|No| C["Create session"]
    B -->|Yes| D["Send to session"]
    C --> D
    D --> E["Authenticate and check ownership"]
    E --> F["Resolve follow-up and retrieve passages"]
    F --> G{"Enough evidence?"}
    G -->|Yes| H["Validate answer and citations"]
    G -->|No| I["Request more context"]
    H --> J["Save turn and return result"]
    I --> J
```

1. The browser sends a typed request to a Next.js server action. The action reads the HTTP-only cookie and forwards a bearer token server-side. Fastify determines the owner from authentication.
2. The first question creates a session. Later messages reuse the ID. A session identifier alone gives no access to its contents.
3. The backend checks for references such as “it” or “that note”. It inspects up to four recent turns and checks whether the citations identify one topic. See section 2.6 for the overlapping-note exception.
4. Retrieval supplies candidate passages. Local Qwen can synthesize a response. The existing extractive fallback can return a supported span. Missing evidence can result in a clarification instead.
5. The backend validates citation labels against retrieved passages. The frontend renders the returned text as plain text. Expand a reference to compare the saved passage with the current item. A valid label identifies a source but does not guarantee every claim is accurate.
6. The database holds questions and results, including cited passages. Session creation and saving are separate requests. A failed first answer can leave an empty chat. A lost response can mean a turn was saved. Check history before resending.

## 2.4 Reading the code

| File | Responsibility |
| --- | --- |
| frontend/app/page.tsx | Server-rendered login or authenticated workspace |
| frontend/app/workspace.tsx | Capture, mode selection, filter state and refresh |
| frontend/app/semantic-search.tsx | Explicit search submission and stale-response handling |
| frontend/app/chat-panel.tsx | Draft, history, conversation and expandable references |
| frontend/app/session.ts | Session cookie and server actions |
| frontend/app/chat-api.ts | Validated request paths, response projection and safe errors |
| backend/src/routes/chat.ts | Authentication, ownership, behaviour commands and persistence |
| backend/src/db/chat-sessions.ts | Session lists, ordered turns and recent context |
| tests/chat-ui.test.ts | Frontend API contract tests with injected responses |

## 2.5 Two-minute presentation

1. Save the umbrella note. Explain why uploads and enrichment run independently of browsing.
2. Filter for “umbrella”. Search for “gear for wet weather”. Explain literal matching versus embedding similarity.
3. Open a result. Switch to Chat, ask where the umbrella is and expand the citation. Point to the exact passage.
4. Ask “Where do I keep it?” If the source is ambiguous, explain why a request for clarification is useful.
5. Return to search. Show the retained result. Reload and show a refreshed search. Reopen Chat to show its saved history. Explain the two storage lifetimes.

**Viva question. Why put a server action between React and Fastify?** It keeps token handling on the server while reusing Fastify’s authentication and owner checks.

**Viva question. Why can search return results when chat declines to answer?** Search ranks neighbours. Chat also requires sufficient supporting evidence.

**Viva question. How could saved chats become a brain map?** Use session IDs for conversation nodes and item IDs for source nodes. Each citation creates a verifiable link. Two sessions citing the same note can share a neighbour. A future owner-scoped graph endpoint could return lightweight links without downloading full transcripts. This view remains planned.

## 2.6 Debugging the Part 5 failures

**Where was memory lost?** React state lasts while the component remains mounted. A page reload destroys that component. The repaired UI uses sessionStorage for a small set of tab preferences and drafts. It stores the active conversation ID and fetches its turns again. This avoids treating stale cached answers as current data. Uploads and chat submissions are never replayed automatically.

**Why did search show session expired?** The original login saved only an access token with a limited lifetime. The search adapter mapped both a missing token and HTTP 401 to the same message. A screenshot cannot distinguish them. The repaired login also sets a session-only HTTP-only refresh cookie. Next.js Proxy obtains a new pair when the access cookie expires and sends the rotated cookies back. Fastify still verifies the access token. A revoked session needs another sign-in. A temporary exchange outage should allow a retry.

**Why did two correct notes confuse the model?** The route previously returned a clarification before calling the model whenever a turn cited multiple items. The repair recognizes a narrow case where text notes share a substantial first sentence after normalizing whitespace, case and “inside the” versus “in the”. The backend retrieves the owner's current sources again and restricts candidates to cited IDs. Distinct opening facts still trigger clarification. Shared openings are a heuristic and do not prove complete documents agree.

**Why did the PDF answer contain one row?** The ordinary chat passage is limited to 1,200 characters and the extractive fallback selects one span. A short request such as “Tell the contents” also lacked a recognized reference. The repair recognizes that follow-up and can extract a list from a qualifying PDF. It reads current text for that owner and parses the first 16,000 characters for a contents heading and page-numbered rows. At most 30 entries are shown within an answer budget. The citation contains the extracted lines. An unrecognized layout falls back to ordinary retrieval. Scanned tables, wrapped rows and later pages can be missed.

**Presentation exercise.** Show two overlapping umbrella notes and ask “Where exactly I keep it”. Change one location, start a fresh chat and inspect the citations. If both conflicting notes are cited, a follow-up should require clarification. Then show how a PDF contents request is answered from extracted rows. These examples separate routing, evidence selection and generation.

## 2.7 Conversation identity, titles and history

An immutable UUID links turns to a session. The user sees a title derived from the first question. Formatting commands and common opening phrases are removed and long text is shortened. A manual rename stores only an override. Resetting it to null restores the derived title without rewriting messages. The database searches the authenticated owner's questions, answer text and custom titles before returning a page. Session order follows the most recent turn.

**Presentation demo.** Pick an old conversation, search by an answer, rename it and refresh. Show that its messages and citations did not move. Reset the title. A rename changes display metadata and supplies no evidence to the model.

**Viva question. Why search before pagination?** Searching the first 50 loaded rows cannot find a matching session on page three. Database filtering makes matches anywhere in the owner's history eligible.

**Viva question. Does saving a chat train Qwen?** The app stores messages for later retrieval. It performs inference with existing weights. It has no training loop or weight updates. A narrow prompt or hand-written rule can still favor one wording. See [the evaluation guide](../docs/frontend-history.md).

## 2.8 From saved answers to a brain map

Imagine two chats cite the same article. The first cites it in three answers and the second in one. Draw three vertices, one for each chat and one for the article. Connect the article to each chat with weights 3 and 1. This is a bipartite graph because each edge joins a chat to a source. Two chats can share evidence without sharing a title.

The database groups by session and item, counting distinct turns. The browser builds an adjacency list in both directions. Prefixing each key with its kind keeps a chat distinct from an item even when their IDs happen to match. Building the map takes linear time in the loaded items, chats and links. Selecting a vertex sorts its neighbours by weight. Four appear in the diagram and all remain available in the list.

For a demonstration, start at a chat, follow a line, read the article and open the second chat. Explain why the line records citation history, even if the source text later changes. The diagram uses ordinary buttons so keyboard users can navigate it. A dark fill and tick indicate the selected workspace mode. The separate focus outline shows what Space would activate.

## 2.9 Development roots, chat sequencing and titles

A lockfile in a parent folder can broaden what the development server watches. Setting the root to the repository includes shared workspaces while excluding the rest of the home directory. A restart followed by an incomplete manifest tells us where loading failed. Measuring memory over time is a separate experiment.

In a demo, send two unrelated questions together. Watch the first turn appear while the second is processing. A loop awaits each response so a follow-up can use the saved turn and each answer retains its own citations. A failed request stops the loop. The draft keeps unconfirmed work because network failure can occur after a database write.

Now name a link before extraction finishes. Show that the chosen label survives processing, then reset it to reveal the extracted title. Two fields let the worker and the user update different information independently. Naming happens after capture, so the UI must distinguish a failed title write from a failed save.
