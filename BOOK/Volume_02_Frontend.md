## Part 18.2 · Editable flashcards

Open Flashcards in a ready source, or use Passages → + Card to choose the evidence first. Enter a question and answer, then save. During review, recall the answer before revealing it. Mark Again for a second pass. Opening the quote returns you to the paragraph or transcript position. [Guide](../docs/part18-2.md)

## Part 18.1 · Source-linked quizzes

Choose Take quiz in a ready reader or use Study this source → Quiz. Select a length and an answer style. Check the highlighted answer, open the supporting passage, then use Resume quiz. From the score screen, retry the missed and skipped questions. [Guide](../docs/part18-1.md)

## Part 17.3 · Mobile controls and large libraries

A title alone keeps Save grey. Use arrow keys on a file to move between rows, Left for its folder and Right for its actions. In Quick open use Page Up and Page Down to cross pages, then Enter to open the active result. Escape dismisses the current panel. [Guide](../docs/part17-3.md)

## Part 17.2 · Mobile sharing

Open New item → Share to Library. Paste a URL or passage, or choose one supported file. Review the destination account, edit the title and save. A supported installed Android app can start this review directly from the system Share menu. [Guide](../docs/part17-2.md)

## Part 17.1 · Browser Clipper

Load extension/ as an unpacked desktop Chrome extension. Choose a page link, passage or screenshot. Review the destination account and contents on /clip. Reopen the extension if the review expires. Discard leaves the Library unchanged. [Guide](../docs/part17-1.md)

## Part 16.2 · Answer modes and recall practice

Click Auto beside Reply style to change the next send. Read the hint before sending. Practise recall hides the answer on screen. Reveal answer restores it without another model request. [Guide](../docs/part16-2.md)

## Part 16.1 · Behaviour Engine · Reply style

Open Reply style by the composer. Use once replaces the choice for the next send. Save default persists it across chats. Selecting Standard and saving clears custom settings. A typed command overrides only its own setting. [Guide](../docs/part16-1.md)

## Part 15.11 · Data export and portability

Settings → Export data shows counts and three independent options. Save each ZIP before continuing. Extract the parts into one folder and open index.md. Review report.json for any unavailable files. [Guide](../docs/part15-11.md)

## Part 15.10 · Duplicate review

Use Duplicates in the sidebar. Compare A and B side by side or stacked on a phone. Open either original, keep both, or confirm one move. Kept pairs can be reopened. Undo and Trash use the existing recovery flow. [Guide](../docs/part15-10.md)

## Part 15.9 · Library Trash

File menus offer Move to Trash. Undo lasts 12 seconds. Open Trash under Workspace to search and restore later. Only Delete forever triggers permanent deletion. [Guide](../docs/part15-9.md)

## Part 15.8.1 · Drop a chat into a message

Place the cursor between two words, then drag a Recent chat onto the message box. The @title appears between those words. The removable label shows the linked chat. Changing the title text detaches it. [Guide](../docs/part15-8-1.md)

## Part 15.8 · Combine chats

Try typing a draft, dragging an earlier chat onto New chat, and pressing Escape. Your draft stays. Repeat and choose Add chat. The title changes only when you check the box. After sending, open a turn number to inspect the earlier exchange. [Guide](../docs/part15-8.md)

## Part 15.7 · Drag into Collections

Try dragging the title of an open note onto the collapsed sidebar. Wait for labels, pause on Collections and move to New collection. Release and type a name. Closing the panel before Create leaves the list unchanged. Drag a saved conversation into the same collection, then choose Undo. The original conversation and its draft stay in place. On a phone use the three-dot menu. On a focused file or chat button press Option+Enter on Mac or Alt+Enter on other desktops. [Guide](../docs/part15-7.md)

## Part 15.6 · Manual summaries and tags

Open a source and choose Edit summary & tags. Try editing only the tags. Separate them with commas. Repeated tags collapse to one chip. Save and reopen. Tags now say Protected. The original summary stays Automatic. Clear a field to keep it blank. Restore auto previews the last available suggestion. Save changes accepts that suggestion. Escape, the cross or a click outside discards unsaved edits. [Guide](../docs/part15-6.md)

## Part 15.5 · Collections

Open Collections in the navigation drawer. Select Add items and choose a document and a saved chat. In the Library three-dot menu, use Collections to add the same document to a second list. Open the first list, remove the document and use Undo. Check its original project and the second list. Try searching by tag or date and opening the original source. [Guide](../docs/part15-5.md)

## Part 15.0.1 · Sidebar Files and project explorer

Use Files between Workspace and Recent. Change layout or filter without opening another panel. On a phone, Browse files opens the drawer before loading source text. For a nested folder, press folder-plus on the intended parent, type a name and press Enter. Escape cancels. Try a duplicate name, correct it, and check the breadcrumb. The root dialog controls the current Include subprojects switch. It does not change permissions or create independent memory. [Guide](../docs/part15-0-1.md)

## Part 15 · Projects and subprojects

A folder is identified by its ID. The path is computed from ancestors. This lets a parent move without rewriting descendant links. The project view separates browsing filters from AI scope. A location selector replaces the tree on narrow screens. Exercise the difference by moving one chat, then reopening it from Recent and checking the evidence stamp. [Guide](../docs/part15.md)

## Part 14.4 · References and comparison evidence

References separates the current extraction from public metadata. The local panel uses original UTF-16 offsets to return to exact wording. It searches a video one cue at a time. Publication lookup requires a distinct review step. Editing the query or switching modes clears prior approval. A pending request has its own controller so a late response cannot replace newer results. Try cancelling a lookup and prove that no request was sent. [Guide](../docs/part14-4.md)

## Part 14.3 · Chapter notes and deeper explanations

The Study guide opens Chapter notes first. Its contents list becomes a selector on narrow screens. Navigation resets the lesson and hidden-answer state. The request hook cancels obsolete requests and checks a key containing the workspace and body. A source jump verifies the selected substring before highlighting it. A cue jump also checks the original timestamp. Download serializes the current section and any generated answer locally. Try revealing an answer, switching chapters and confirming that the old answer is gone. [Guide](../docs/part14-3.md)

## Part 14.2.1 · Chat and workspace controls

Choose Chat to start a conversation or choose a title under Recent to resume. The arrow beside Recent hides the list. Use the search icon beside it or in the chat toolbar. The whole page scrolls and ordinary drafts use per-tab storage. Close Connections with × and reopen it from the right-pane icon. Reader space grows while the pane is hidden. [Guide](../docs/part14-2-1.md)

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

## 2.10 Responsive workspace and private view state

A useful way to present the redesign is to follow one note. Open **New item**, type a draft, close the dialog and reopen it. A native HTML dialog controls visibility and keyboard focus. React keeps the composer mounted, so closing it preserves the draft. The existing session-scoped storage hook can also restore text after reload. File bytes stay out of browser storage.

Save the note. The server still checks ownership. The client returns to Library and clears filters so the new entry is visible. The grid and compact list render the same filtered collection. Switching layouts changes CSS and the saved view preference. It does not require another database query. The API already supplies newest-first ordering. Reversing the filtered copy produces oldest-first order without mutating the source array.

Open a card and choose a tag. The reader looks up the selected ID in the latest item list, so a refresh can show a changed title or completed extraction. A tag shortcut resets conflicting filters and applies an exact case-insensitive comparison. Keyword filtering scans loaded fields. Semantic search makes a separate authenticated request for conceptually related text.

On desktop the navigation sits in a side rail. On a phone the same controls move to the bottom. The selected state is exposed through aria-pressed. Keyboard focus has its own outline. A single navigation component avoids conflicting active views.

For a demonstration, switch from a search result to Chat and back. Hidden panels keep in-memory state. After a reload the app requests private results again. Sign out to show that session-specific workspace fields are cleared. A successful interface test still leaves a separate question for evaluation. Does each cited excerpt actually support the answer?

## 2.11 Explorer and related sources

Explorer reuses the same authenticated item list as grid and list. Each folder is a group computed from source type. Collapsing Notes changes the screen without moving files in private storage. The tab remembers a selected ID. The reader resolves it from the current filtered results each time, so a filter cannot expose an excluded item.

Open two notes that share a tag, then one with an unrelated tag. The side panel ranks up to eight other matching items by the number of shared, case-insensitive tags. Each point opens a document. The list below gives the same links with titles and matching tags. A shared topic suggests a reading path. Only the separate Brain map represents evidence cited by chats.

On mobile, selecting a source opens the reader and Files returns to the tree. Switching to grid or list restores the original Part 9 presentation. Titles remain editable, while extracted text is read-only.

## 2.12 Dusk, motion and keyboard navigation

To demonstrate this milestone, open a source, move over the sky, then enter focus mode. The reading surface is the same document in both views. Hiding the artwork and side panels leaves the reader free to concentrate on the original text.

### How a landscape fits into a web app

The Sky component draws stars, an illuminated sky, a lake and progressively darker ridges on two canvases. Midpoint displacement creates the irregular mountain outlines. Each step inserts a point between two existing heights and adds a smaller seeded offset. This yields large peaks and fine detail without storing thousands of SVG elements.

A ResizeObserver requests a fresh painting when the cover changes size. Backing dimensions are capped to limit memory on high-density screens. Moving the pointer changes two CSS variables. The background and foreground translate at different rates, so the scene gains depth without repainting every tree per frame. The veil and meteor use CSS. The operating system can disable animation. The Still setting also disables it in the workspace. All artwork stays behind the controls.

### From shortcut to source

Quick open handles Command-K and Ctrl-K and searches authorized titles and tags already in memory. An input keeps keyboard focus while aria-activedescendant identifies the current option. Default Enter handling is cancelled to avoid reactivating the launcher when the dialog closes. A selection clears filters and resolves an ID against current library data. Semantic search remains a separate server request.

### What the dots mean

A hollow point represents a tag from the open source. It acts as a filter. A filled point opens a related file. Both are actionable buttons and related titles also appear in a list. Unrelated files never acquire edges just to fill a diagram. Brain map uses recorded chat citations. This is a useful distinction to explain during a project presentation.

### What to measure

Check navigation with keyboard only, small screens, long titles, disabled storage, reduced motion and a second account. Test repeated Enter and Escape events as well as appearance. A browser fixture can validate an interaction without proving that a real Supabase session or AI answer is correct.

## 2.13 Persistent themes and shared layouts

Try switching from Dusk to Ember while reading a note. The text stays in place because the picker changes a data attribute on the document. CSS variables translate that one choice into surface, text, action and accent colours. A new component can use those same variables to inherit every palette.

A server cannot see browser local storage. A short script in the head checks the saved name against an allow-list before the first paint. React starts with a stable server snapshot and then reads the document through useSyncExternalStore. A local event informs controls in this document. The browser storage event informs other tabs. Storage failures leave the current selection usable in memory.

For a demo, open two windows and change the theme in one. Then sign out. The colour preference survives because it belongs to this browser, while account content must stay isolated. A future shared Next.js layout can keep these controls mounted as individual pages change. See [the route plan](../docs/part9-3.md).

## 2.14 Multipage navigation and private deep links

Start in Search, open a source and press Back. The address changes twice while the application keeps your query. Next.js maps a page file to a URL. The folder named (workspace) groups pages under a shared layout without adding a URL segment. A folder such as [itemId] represents a changing record identifier.

The URL owns the current page. The shared layout keeps ongoing work mounted. Session storage restores tab preferences and drafts after a reload. Persistent browser storage holds the theme. The authenticated backend owns saved records. This division lets a bookmark open the same record without putting a question or note in the address.

A link identifies a record. The signed-in account determines access. Demonstrate this by opening a private item in two browser profiles belonging to different accounts. Explorer must show an unavailable state for the second account. A saved chat link goes through the existing authenticated messages API. The sign-in form accepts only known workspace destinations so an arbitrary return address cannot send someone elsewhere.

After the first successful batch, replacing /chat with the saved conversation address avoids a redundant history entry. Reopening that address reads saved messages. It never repeats the question submission.

## 2.15 From saved citations to a 3D map

Imagine two chats citing the same PDF. One cites it in three answers and the other in one. You get three vertices and two edges with weights 3 and 1. This is a bipartite graph. Each edge joins a chat to a source. A note with no citations has degree zero. If two notes sit close together on the screen, their positions alone tell you nothing about their topics.

The frontend constructs an adjacency map so either endpoint can find its neighbours. It chooses up to 80 vertices for the 3D layout, prioritising direct citations. A spiral distributes the initial points. Springs pull connected vertices together, repulsion separates pairs, and the centre stays pinned. Each of the 72 iterations compares at most 3,160 pairs. The directory remains available beyond that limit.

Orbit changes the camera by rotating each point around two axes. Perspective multiplies its horizontal and vertical coordinates by 3.6 divided by (3.6 minus its rotated depth). Closer points look larger. The browser draws SVG lines and HTML nodes from the resulting screen coordinates. The alternative 2D view places neighbours on a circle and skips the force simulation.

For a presentation, select the PDF and compare the two answer counts. Orbit, reset and switch to 2D. The layout changes while the same citations remain. Then open a saved chat and show the evidence behind one edge.

## 2.16 Finding related sources without changing the evidence

Imagine a PDF on volcanic eruptions, a note about lava and a photo of a geology diagram. A chat might cite only the PDF. The map can still suggest the note through its indexed text, and the photo through OCR. A citation answers “what did this answer use?” A suggestion answers “what else might I read?”

Each source has a vector representing a short portion of its text. PostgreSQL compares two directions using cosine similarity. For example, a distance of 0.18 gives a similarity of 0.82. That pair clears Balanced and disappears on Strict. A score of 0.82 does not mean an 82% chance of truth. Requiring both sources to rank one another highly limits the links a general introduction can attract.

React keeps citation counts and suggested neighbours in separate maps. Starting from an unseen source, it follows suggested links until no new source is reachable. This connected component is a topic group. If A links to B and B to C, all three can appear together without a direct A–C match. Hiding B–C can split the group. The saved evidence stays intact.

For a demo, switch from Citations to Related, inspect one link, then change the threshold. Explain why two documents with the same introduction can score highly despite different conclusions.

## 2.17 Verified accounts and private profiles

A username can change in a future release. Moving every note and chat when it changes would be risky. Instead each profile uses the permanent Supabase user ID that already owns the library. A user can finish setup later without losing their files.

Imagine two students requesting River and river. Both can receive email codes. After verification the database compares lowercase forms for uniqueness and PostgreSQL accepts one insert. The other student keeps their verified identity and can retry with a different handle. A check in React alone could allow both requests through at the same time.

When a student signs in with a handle, the Next server asks Fastify privately for the corresponding verified identity. Supabase checks the password. Next compares the returned ID to the expected owner before approving the session. Name fields are display data and cannot grant access.

For a demo, open a private chat link while signed out. Sign in by username, return to the chat, then try the same link from a second account. Explain where the owner check happens and why hiding a navigation link alone cannot protect a chat.

## 2.18 Matching a username and verifying a session

Reservation and sign-in use different comparisons. If River belongs to one user, a second user cannot claim river. Only River matches the saved name during sign-in. Keeping the original case makes that distinction possible.

Email verification proves mailbox access during registration. Returning users prove their identity with the password. Fastify checks the authenticated user and password method before recording the session ID. Cookies then preserve that session on reload. Removing the recurring code trades a second check for convenience, so a stolen password alone can now grant access.

The recovery form gives the same instructions for every address. A different message for unknown accounts would let strangers discover who uses the app. In a demo, show the separate steps of requesting a reset, proving mailbox access and signing in with the new password.

## 2.19 Google sign-in and account ownership

A Google credential proves identity only after the provider exchange succeeds. The browser receives a hash of a random challenge. The server checks the original value against a short-lived request and supplies it to Supabase during exchange. A second attempt with that value fails.

Supabase chooses the user UUID. Existing profiles keep their names, items and chats. A new user chooses a username before entering the workspace. Profile suggestions and photos are presentation data. They never establish ownership. The [runbook](../docs/google-signin.md) includes a two-user check for that boundary.

## 2.20 GitHub sign-in and redirect handling

GitHub returns to Supabase, then Supabase returns a code to the app. The app removes the code from the address bar and submits it through a server action. The PKCE verifier stays with the server that started the attempt. The app checks the provider identity before granting workspace access. The saved destination is validated again before navigation. [Setup and tests](../docs/github-signin.md).

## 2.21 Microsoft and provider-specific identity checks

A shared button component can start two distinct authorization flows. Each provider keeps a separate cookie, callback and server-side verifier. For Microsoft, the backend checks the subject returned by UserInfo against the Azure identity. The workspace reads the profile only after sign-in. [Microsoft setup](../docs/microsoft-signin.md).

## Part 12.1D · Profile editing

Settings passes the saved profile into a controlled editor. Save checks the active workspace session and refreshes the layout. Cancel discards the draft. See [acceptance steps](../docs/profile-edit.md).

## Part 13.2D · Mobile startup and workspace actions

A library list needs a title, type, status and a short preview. The reader alone needs the whole document. Keeping those requests separate lets a phone display the list without decoding every book. Filter by a phrase near the end of a PDF to see why the filter also asks the server for IDs. The shared action dialog uses a sibling button and a stable ID. Two identical titles can safely refer to different files. Light and dark are the only current palettes. [Installation and acceptance](../docs/part13-2d.md)

## Part 13.2D.1 · Daybreak

### 1. Separate display preferences from content

The reader keeps its typography setting in the tab. Changing Aa updates the preview and document together. A theme survives a new tab, while text size, motion and font use the current workspace session. Color tokens update the SVG landscape without another image request.

### 2. Preserve user intent

Selecting a suggested question fills an empty draft. The user can edit it before pressing Ask. A non-empty draft removes the suggestions. Source icons in Connections open related items, while a hash node filters by tag.

### 3. Exercise

Choose Serif and Larger together. Verify the source computes to 23 pixels, then switch themes. Open a failed upload and cancel Delete. Explain why an identifier remains reliable when two titles match. Repeat with the sample phone server and compare its purpose with the offline HTML preview. [Mac guide](../docs/daybreak.md)

## Part 13.2E · Signature

### 1. One visual identity

AccountScene places a wide S behind the account form. Each small node follows the same visual language as Brain Map. The reader uses an SVG thread, with optional landscape and plain covers. The theme changes colors in place. Authentication stays inside AccountForm. Only the offline sample substitutes an account card.

### 2. Three dividers for four columns

Start with 1440 pixels. A navigation width of 217, Files at 323 and Connections at 278 leave 622 pixels for the reading column. Widen Files by 32 pixels and the reader has 590. Reserving a minimum reading width prevents long filenames or a saved desktop layout from pushing a whole column off a smaller screen.

PaneFrame exposes the widths as CSS variables. A pointer drag uses capture so the grip still receives events after the pointer travels outside it. The Connections handle moves left to make the last column larger. ResizeObserver recalculates the inspector when the available map space changes. Browser storage saves only preferred widths. A narrower window temporarily clamps those values.

### 3. Verify the interaction

Drag each handle, reload and repeat with the keyboard. Check that the reading column shrinks by the combined change. Reset one handle, then reset them all. Switch to a phone width, open a file and return to the list. Restore desktop width and check that navigation remains usable. The automated examples live in tests/panes.test.ts and tests/phone/panes.py.

## Part 14.1 · Study one saved source

A guide opens on demand from the Explorer reader. The first request waits until the user selects Study this source. The view can show a summary of exact lead lines even when a model is unavailable. Selecting a text citation checks the saved slice against the open document before highlighting it. With video cues the reader clears the transcript filter and seeks to the recorded start time. Try a duplicate paragraph and verify that the second occurrence opens at its own position.

## Part 14.2 · Selected-source chat

Use a tag to narrow the picker, then explicitly select documents. Filtering the visible rows preserves already checked items. Compare needs at least two. The picker edits a draft that commits only on confirmation. The saved result retains a snapshot for each question. Try reopening a chat and switching to Use all. The [Part 15 prototype](../docs/part15-projects.md) exercises a parent tree and breadcrumb paths.
