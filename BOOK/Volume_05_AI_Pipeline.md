## Part 18.2 · Editable flashcards

Suggest a card uses the existing missing-word quiz logic on one chosen passage. Users can rewrite both sides. The attached quotation remains separate. No model grades a response, and a saved answer never becomes source evidence for chat. [Guide](../docs/part18-2.md)

## Part 18.1 · Source-linked quizzes

The current quiz hides original words in a saved sentence. It favours explicit definitions and draws alternatives from the same item. Typed comparison normalizes Unicode, case and whitespace. The score measures wording recall. It cannot grade a paraphrase or validate the truth of an uploaded statement. [Guide](../docs/part18-1.md)

## Part 17.2 · Mobile sharing

A share is a draft until Save. The normal Library processing pipeline handles the saved item. A saved file can still be waiting for extraction or indexing. No model is needed to review a share. [Guide](../docs/part17-2.md)

## Part 17.1.1 · Teach evidence check

For a single eligible source, the Teach retry uses one exact sentence about the requested event. Qwen checks the event, the reason and their relationship against the whole passage. The server rejects unsupported, inconsistent and incomplete verdicts. It chooses the citation from the authorized source and returns the original sentence only.

## Part 17.1 · Browser Clipper

For a single selected source in Teach, an English why question with no previous context can receive one additional independent review of a unique causal sentence. It must match the key terms and pass citation and property checks. The source permissions and comparison coverage remain unchanged. [Guide](../docs/part17-1.md)

## Part 16.2 · Answer modes and recall practice

Auto uses question wording to choose between a factual lead, a short teaching sequence and the ordinary reply style. The prompt never authorizes new sources. Explicit facts can bypass generation, and a teaching request with limited evidence may return only the supported fact. [Guide](../docs/part16-2.md)

## Part 16.1 · Behaviour Engine · Reply style

The shared parser strips command prefixes before retrieval. A typed command takes priority for that setting. Detail guides generation within the evidence available. The formatter preserves the citation text in validated replies, including selected-source chats. [Guide](../docs/part16-1.md)

## Part 15.11 · Data export and portability

Exports can include 768-dimensional vectors for saved items and passages, positions, lengths and content hashes. Missing embeddings stay absent. No re-embedding, OCR, transcription or inference runs during export. [Guide](../docs/part15-11.md)

## Part 15.10 · Duplicate review

Exact groups use a digest to narrow comparisons, followed by actual text equality. Similar wording uses existing mutual Brain Map links at cosine similarity of at least 0.95 from the latest 200 eligible indexed items. A score is not a probability. No new model is needed. [Guide](../docs/part15-10.md)

## Part 15.9 · Library Trash

Trashed items leave active retrieval. Restoring saved embedding rows and passages makes indexed content searchable again without asking Ollama to recompute vectors. Previous answers may retain excerpts. [Guide](../docs/part15-9.md)

## Part 15.8.1 · Drop a chat into a message

The title is readable prompt text. Only IDs inserted through the reference action can request chat history. Manually typing @Title has no special privileges. The assistant uses the same bounded context and fresh Library citations as in 15.8. [Guide](../docs/part15-8-1.md)

## Part 15.8 · Combine chats

For each direct chat, score sampled questions and earlier replies by shared terms, using recency for ties. The model gets up to two shortened turns per chat. Only independently retrieved passages can support a citation. Title generation is optional and uses local Qwen with a keyword fallback. [Guide](../docs/part15-8.md)

## Part 15.6 · Manual summaries and tags

An AI task may finish while someone is editing. When it writes a protected column, PostgreSQL saves the incoming suggestion separately. The manual value stays visible in Library. Resetting a field restores that suggestion or its prior automatic value if no newer suggestion was written. An empty protected field is intentional. Editing never schedules inference. A worker can still generate missing automatic tags when the summary is protected. [Guide](../docs/part15-6.md)

## Part 15 · Projects and subprojects

Project retrieval first expands active membership, then passes only these IDs to the owner-filtered passage ranker. Ranking considers every current indexed candidate before choosing up to five. The same evidence reviewer used for selected sources checks the draft. A membership and content version is checked again before saving. Moving a file between questions changes the next search while the prior cited excerpt remains historical. [Guide](../docs/part15.md)

## Part 14.4 · References and comparison evidence

The Mac reported review-quote-mismatch even when short comparisons constrained quotation text. A global list of sentences allowed a correct string with the wrong label. Each candidate now has a unique integer ID bound to one source and one exact sentence. The reviewer decides whether the draft is supported and selects IDs. Code requires exactly one per selected label before reconstructing evidence and running the existing checks. Larger inputs retain exact substring checks. Neither structural validity nor a matching Crossref record proves that an explanation is correct. Public metadata stays outside retrieval and generation. [Guide](../docs/part14-4.md)

## Part 14.3 · Chapter notes and deeper explanations

Local Qwen receives one to five numbered excerpts. It returns two to four steps, a question and an answer. Validate the object shape, lengths, unique steps and reference range. The reader supplies the original text. A valid link alone cannot prove a claim. For short comparisons the reviewer can choose from up to 24 exact sentences of at most 280 units each and 2,400 combined. Application code checks each against its label and selected chat requires full source coverage. Larger evidence sets retain the existing substring checks. Test by swapping two quotes and checking that the comparison is declined. [Guide](../docs/part14-3.md)

## Part 14.2.1 · Chat and workspace controls

A comparison still requires a quote from each selected source. The local check distinguishes abstention, missing source labels, evidence rejection and incomplete coverage. Its two synthetic passages bypass database retrieval, so also test real indexing separately. [Guide](../docs/part14-2-1.md)

# Volume 05 — AI Pipeline

*(started August 12, 2026)*

---

## 5.1 The First Stage, and Why It Isn't Extraction

If you read `AI_MEMORY/ARCHITECTURE.md`'s Section 6 before this session, it
described a pipeline in a specific order: extraction, then LLM tagging and
summarization, then embedding. So it's fair to ask why this volume's first
real chapter is the *second* item on that list, not the first.

The honest answer is that "extraction" isn't one thing — it's a different
piece of work for every source type. Extracting the readable text out of a
web page (FR-1: fetch a URL, strip the navigation and ads, keep the
article) is a genuinely different problem from OCR on a photographed page,
which is different again from transcribing audio. None of that exists yet
for a simple reason: `POST /items` (Volume 03) only accepts
`source_type: "text"` right now. There's nothing to extract from a URL
this codebase can't even capture yet.

But every text item *already has* its content — the "extracted text" for a
pasted note is just the note itself. That means the very next stage in the
pipeline — turning raw text into a summary and a set of tags — is fully
buildable today, against real, already-capturable items, without first
reopening `POST /items` to accept new source types. That's the case for
building this stage second, ahead of extraction, even though the diagram
drew it that way. Chasing the diagram's order over what's actually
buildable right now would have meant a bigger, riskier change (fetching
arbitrary user-submitted URLs safely is its own real design problem) in
service of matching a picture, not the underlying goal. Full reasoning:
`adr/0010-llm-provider-for-tagging-and-summarization.md`.

## 5.2 What FR-11 Actually Asks For — and What This Chapter Deliberately Skips

The PRD's FR-11 (Section 8.2) lists three things an LLM should produce for
every item:

- (a) a 2-3 sentence summary
- (b) 3-6 auto-generated tags
- (c) a suggested category or project

This chapter's stage (`worker/src/jobs/stages/generate-summary-and-tags.ts`)
implements (a) and (b). It does not implement (c) — and understanding *why*
is a useful lesson in reading a spec against the rest of the system, not
in isolation. FR-11(c) asks for a suggested *project*, but there is no
`project` table in the database. `item.project_id` exists as a column, but
it has no foreign key pointing anywhere (`AI_MEMORY/DATABASE_SCHEMA.md`),
because `Project` is a Phase 2 entity (PRD Section 16) that hasn't been
designed yet. Writing code that "suggests a project" when there's no
`project` table to suggest one *from* would mean inventing a shape for
that entity right now, off to the side, guessing at what Phase 2 will
actually need — precisely the kind of quiet architectural decision
`.meta/PROJECT_PRINCIPLES.md` asks to avoid making implicitly. So (c) is
left out, on purpose, tracked openly in `AI_MEMORY/TASK_CONTEXT.md` rather
than silently skipped.

One more thing worth naming: this stage doesn't generate a *title*,
either — even though `item.title` exists as a column and sits `null` for
every text item. That's not an oversight; FR-11 simply doesn't ask for
one. The PRD's only mention of title generation is FR-1, and it's specific
to URL captures ("fetches + extracts... article text, title, author,
publish date, hero image") — a byproduct of parsing a web page's own
`<title>` tag and metadata, not something an LLM invents from scratch for
a pasted note. Text items keep `title: null` until URL capture exists.

## 5.3 A Narrow Interface for "Ask an LLM Something"

Every other piece of I/O in this codebase — the database, the queue — got
the same treatment the first time it showed up: a small interface
describing exactly the operations needed, a real implementation behind it,
and a fake standing in for tests. `worker/src/db/items.ts` does this for
Supabase; `backend/src/queue/item-processing.ts` does it for BullMQ. The
LLM client (`worker/src/llm/client.ts`) follows the identical shape:

```typescript
export interface LLMClient {
  generateSummaryAndTags(text: string): Promise<SummaryAndTags>;
}
```

One method, one job. Not "a generic chat client" or "a wrapper around
whatever Anthropic's SDK exposes" — just the one operation this stage
actually needs. This matters for the same reason it mattered for the
database: `worker/src/jobs/stages/generate-summary-and-tags.test.ts` can
hand this interface a fake that returns a canned `{ summary, tags }`
instantly, with no network call, no API key, and no cost — see
`CODING_STANDARDS.md`'s Testing Standards, which asks for exactly this:
pipeline steps testable "with mocked AI calls," not against a live key.

## 5.4 Why This Client Skips the SDK

Anthropic publishes an official Node SDK (`@anthropic-ai/sdk`). This
project doesn't use it here — `llmClient`'s real implementation calls
`fetch` directly against `https://api.anthropic.com/v1/messages`. That's
worth explaining, because "don't use the official SDK" can look like an
odd choice at first glance.

The SDK's real value shows up for things this stage doesn't do: streaming
a response token-by-token, holding a multi-turn conversation, handling
tool-use round-trips. This stage does none of that — it sends one block of
text, asks for one JSON object back, and it's done. `fetch` is already
available in Node (this project requires Node ≥20, and global `fetch` has
shipped since Node 18), so calling the API directly costs nothing in new
dependencies. `.meta/PROJECT_PRINCIPLES.md`'s Dependency Policy — prefer
the smaller, more boring choice unless there's a concrete reason for the
bigger one — points the same direction here that it pointed for auth
(Volume 07, Section 7.2, skipping a JWT library for the same kind of
reason).

This isn't a permanent verdict on the SDK, though. The moment this project
builds the chat feature (PRD Section 10), streaming and multi-turn
conversation stop being unused SDK features and start being exactly what's
needed — that's the moment to revisit this decision, not before. See
`adr/0010-llm-provider-for-tagging-and-summarization.md`'s Alternatives
Considered for the fuller version of this argument.

## 5.5 Getting Structured Data Out of a Model That Talks in Prose

An LLM's native output is text. This stage needs two specific fields:
a summary string and an array of tags. The way that gap gets closed is
worth walking through, because it's a pattern that shows up constantly
once you're building anything that needs an LLM to produce *data*, not
just a conversational reply.

The trick is the system prompt. `llm/client.ts`'s prompt doesn't ask the
model to "summarize this" — it asks for exactly one thing back: a single
JSON object, no prose around it, in an exact shape:

```
Respond with ONLY a single JSON object and nothing else — no prose,
no markdown code fences. The object must have exactly this shape:
{"summary": string, "tags": string[]}.
```

That's a request, not a guarantee. Models are good at following formatting
instructions, but "good at" isn't "always" — a model might wrap its answer
in a ` ```json ` code fence anyway, out of habit from other contexts where
that's the convention. So the code that reads the response doesn't just
`JSON.parse` it blindly; `parseSummaryAndTagsResponse` strips a code fence
first, if one's there, *then* parses. That's defensive, not something the
design depends on — a model that ignored the instruction entirely and
returned actual prose would still fail to parse, and the stage would throw,
which is the correct outcome (better a visible failure than silently
writing garbage into `item.summary`).

The parsing function goes further than "did this parse as JSON" — it
checks the *shape*: is `summary` really a non-empty string, is `tags`
really an array. If either check fails, it throws with a specific message
naming which part was wrong, rather than a generic "bad response" — the
same principle `db/items.ts`'s error handling has followed from Volume 03
onward: an error message that tells you exactly what to go look at.

Tags get one more pass: trimmed, de-duplicated, capped at six (FR-11(b)'s
upper bound). This is normalization, not rejection — a model that
returns `"notes "` with a trailing space, or the same tag twice, isn't
returning a broken response; it's returning a slightly untidy one, and
untidy is worth cleaning up rather than failing on.

## 5.6 Retries and the Cost of Doing Something Twice

Volume 03 (Section 3.10) already covered BullMQ's retry policy: a failed
job gets tried again, up to three times (Decision #13's `attempts: 3`).
That policy was designed before any stage did anything that cost money.
It's worth revisiting now that one does.

Picture this sequence: `generateSummaryAndTags` runs, successfully calls
the LLM, successfully writes `summary` and `tags` to the row — and *then*,
for some unrelated reason (a network blip, say), the final
`repo.updateItemStatus(itemId, "ready")` call fails. `processItemJob`
catches that, marks the item `"failed"`, and BullMQ retries the whole job
from the top. Without any special handling, that retry would re-run
`generateSummaryAndTags` — which would call the LLM a second time, for
content that's already been summarized, and pay for it twice.

The fix is a single early check, right at the top of the stage:

```typescript
if (item.summary) {
  return;
}
```

If the item already has a summary, the stage has already done its job —
it returns immediately, without touching the LLM again. This is the same
idea as an HTTP `PUT` being idempotent: calling it twice with the same
input should leave things in the same state as calling it once, not do
the work twice. Right now, with exactly one stage in the pipeline, this
check can't actually be exercised in production — there's no *later*
stage whose failure could trigger this exact retry scenario yet. It's
here anyway, because it's the correct behavior the moment a second stage
gets added after this one, and because "cheap now, expensive to add
later" doesn't apply here — it's one `if` statement.

## 5.7 A Bug That Was Hiding in Plain Sight

While building this stage's test file
(`worker/src/jobs/stages/generate-summary-and-tags.test.ts`), something
unrelated to the AI pipeline itself surfaced: `npm test` reported success
— zero failures — while silently running *none* of that file's tests.

The cause was in `worker/package.json`, in a line that looks
straightforward:

```
"test": "node --import tsx --test src/**/*.test.ts"
```

This looks like it hands the glob pattern `src/**/*.test.ts` to Node's
test runner, and lets Node figure out which files match. But an npm
script doesn't run directly — it runs through a shell (`sh -c "..."`),
and that shell sees the unquoted `**` *before* Node ever does. Most
shells' `**` — bash without the `globstar` option enabled, and POSIX `sh`,
which never supports `globstar` at all — treats `**` exactly like a
single `*`: it matches one path segment, not "any number of nested
directories," which is what `**` means in Node's *own* glob
implementation. So `src/**/*.test.ts`, expanded by the shell, behaves
like `src/*/*.test.ts` — matching `src/jobs/process-item.test.ts`
(two segments deep) just fine, but silently matching nothing for
`src/jobs/stages/generate-summary-and-tags.test.ts` (three segments deep).
The shell hands Node a list of literal filenames that never included the
new file at all — Node isn't skipping it; Node never hears about it.

Every test file that existed before this session happened to sit exactly
two directories deep, which is exactly why this had never surfaced. The
fix is one character short: wrap the pattern in quotes.

```
"test": "node --import tsx --test 'src/**/*.test.ts'"
```

Quoted, the shell leaves the string alone and passes it through
literally — and Node's own test runner, which *does* implement proper
recursive `**` matching, expands it correctly. The same fix went into
`backend/package.json`, even though nothing there had tripped over it
yet — every backend test file also happens to be exactly two levels deep,
today. That's luck, not a guarantee; the same latent bug was sitting
there too, just unfired.

The general lesson, worth carrying into any future npm script: if a
script's whole point is "let tool X handle this pattern," check whether
the shell is quietly handling it first, with different — often narrower —
rules than the tool you meant to delegate to.

## 5.8 What This Sets Up, and What's Deliberately Left Undone

**Every text item now gets real content, not just a status change.**
Before this chapter, `status: "ready"` meant only "the pipeline ran
without throwing" — an honest but fairly hollow guarantee, and one the
docs went out of their way to flag as a limitation (Volume 03, and
`API_SPEC.md`'s previous wording for `POST /items`). From this point on,
`"ready"` means a real summary and real tags exist on the row.

**Not built yet, and not guessed at:** title generation, category/project
suggestion (Section 5.2, above), and every other pipeline stage —
extraction, OCR, transcription, embedding — remain exactly where Volume 03
left them: real entries waiting to be written, each in its own file, each
pushed onto `PIPELINE_STAGES` without disturbing the loop around it. This
chapter is proof that promise holds: `generateSummaryAndTags` is one more
file in `worker/src/jobs/stages/`, and `process-item.ts`'s orchestration
logic — the loop, the try/catch, the status writes — didn't change at all
to make room for it. What *did* change was one new parameter
(`processItemJob`'s `stages` argument, Section 5.3's testing story
depends on it) — a small, deliberate adaptation, not a redesign, and one
worth naming rather than leaving implicit.

---

## 5.9 The Second Stage Arrives, and the First One Doesn't Notice

Section 5.1 promised something specific: that extraction and tagging would
turn out to be separable, and that once a real source type existed to
extract *from*, adding an extraction stage would mean writing one more file
and pushing it onto `PIPELINE_STAGES` — nothing more. This section is that
promise getting tested for real, not just asserted.

`worker/src/jobs/stages/extract-article-text.ts` is the second real entry
in the array, and it runs *first*:

```typescript
export const PIPELINE_STAGES: Stage[] = [
  extractArticleText,
  generateSummaryAndTags,
];
```

The interesting part isn't the new file — it's the file that *didn't
change*. `generateSummaryAndTags` (Section 5.1 onward) already had exactly
the check this composition needed, written for a completely different
reason months earlier: it re-fetches the item fresh from the database and
no-ops if `extracted_text` isn't there yet. That check existed to guard
against a text item somehow reaching this stage before its content was
set — an edge case that, at the time, could never actually happen (text
items get their `extracted_text` at creation). Now it does something it
was never written for: it's the exact mechanism that lets a brand-new
source type slot into the pipeline months later, without anyone opening
`generate-summary-and-tags.ts` to teach it about "article" items at all.
That stage still has no idea articles exist. It just knows how to wait for
text, and text is what it gets, eventually, whichever stage put it there.

This is worth sitting with, because it's easy to build a defensive check
like that and never learn whether the defense was actually load-bearing.
Here, it was — not by design foresight exactly, but by the shape of the
architecture making the "right" defensive check also the "necessary"
compositional one. `adr/0009`'s original bet (stages are ordinary
functions, pushed onto an array, and the array's *order* is the entire
coordination mechanism between them) held up under its first real test
with an actual ordering dependency between two stages.

## 5.10 Why Extraction Needed a Real Library, and the LLM Client Didn't

Section 5.4 explained, at some length, why the LLM client calls Anthropic's
API directly rather than pulling in the official SDK — the task was one
simple request/response call, and a whole SDK would have been solving
problems this codebase didn't have yet. It would be easy to walk into this
chapter assuming the same instinct applies here: avoid the dependency,
write a simpler version by hand. It doesn't, and the reason why is worth
being precise about, because "prefer fewer dependencies" is a real
principle this project follows — right up until the point where the thing
being avoided *is* the actual work being asked for.

FR-7 doesn't say "get some text off the page." It says "extract clean text
(strip ads/nav) using a readability-style parser." That's not incidental
plumbing around a simple task — figuring out which part of an arbitrary
web page is the article, and which part is navigation, a related-posts
widget, a comment section, or a newsletter signup footer, is a genuinely
hard problem with no clean shortcut. A regex-based stripper, or a naive
"grab the biggest `<div>`" heuristic, wouldn't be a smaller version of
FR-7 — it would be a different, much worse feature that happens to share
a name with it, silently failing at the one thing the requirement actually
asks for while looking, at a glance, like it's done.

So `worker/src/extraction/article-extractor.ts` reaches for Mozilla's own
Readability library — not a random third-party package, but the literal
engine behind Firefox's Reader Mode, maintained by the organization that
also maintains the browser it ships in. It needs a real DOM to operate on
(it was written to run against a browser's own `document`, not a raw
string), so `jsdom` comes along with it, giving Node something to hand it.
Two new dependencies, where the previous chapter added zero — a real
change in posture, and `adr/0011` says so explicitly rather than quietly
treating "add a library" and "don't add a library" as the same instinct
applied twice.

## 5.11 A Test That Contradicted Its Own Assumption

`article-extractor.test.ts` was written with a specific expectation:
Readability either finds a real article and returns it, or it finds
nothing and returns `null`. That's the natural mental model — "found
something" or "found nothing" — and the first version of
`parseReadableArticle` was written to match it.

A test built to check the "found nothing" branch — a bare page with just a
`<nav>` and one link, no article anywhere — didn't confirm that
assumption. It contradicted it. Readability returned an "article" whose
entire `textContent` was `"Home"` — the nav link's own label, parsed as if
it were the page's content, because *something* in the document technically
qualified as "the most article-like thing here" by whatever internal
scoring the library uses, even though nothing article-like actually
existed.

This is exactly the value of testing against a real library with a real
fixture instead of only testing against fakes that return whatever a test
author expects them to return. A fake `ArticleExtractor` (used in
`extract-article-text.test.ts`, Section 5.12) can only ever behave the way
someone imagined it would — it can't surprise you. `parseReadableArticle`'s
own test, run against the real library, did surprise the very person who
wrote both the code and the test, in the same sitting. The fix is a single
added condition:

```typescript
if (
  !article ||
  !article.textContent ||
  article.textContent.trim().length < MIN_EXTRACTED_TEXT_LENGTH
) {
  return { title: null, text: null };
}
```

`MIN_EXTRACTED_TEXT_LENGTH` is deliberately blunt — 200 characters, chosen
because a real extracted article is essentially always much longer than
that, not because 200 is some principled boundary between "real content"
and "noise." It's the same category of constant as `MAX_INPUT_CHARS` back
in Section 5.6: a reasonable guess standing in for a measurement nobody
has the real-world data to make yet.

## 5.12 Two Kinds of "No Network," and Why Both Matter Here

This chapter's tests split cleanly into two groups, and the split isn't
arbitrary — it mirrors a distinction the LLM chapter already drew
(Section 5.3), applied to a case where it matters slightly differently.

`extract-article-text.test.ts` tests the *stage* — the orchestration:
does it fetch the item, does it skip source types it doesn't handle, does
it skip items already extracted, does it propagate a failure correctly.
Every one of these tests hands the stage a fake `ArticleExtractor` — an
object that returns canned `{ title, text }` values instantly, never
touching a real URL. This is the same shape `generate-summary-and-tags.test.ts`
uses for its fake `LLMClient`.

`article-extractor.test.ts` tests something the LLM chapter's equivalent
file (`llm/client.test.ts`) doesn't have an analogue for: it runs the
*real* parsing library, for real, against real (if small) HTML strings.
Not a fake standing in for Readability — actual Readability, actual jsdom,
actually building a DOM and actually scoring which part of it looks like
an article. This is possible, and safe to put in an automated test suite
that must never touch the network, only because `parseReadableArticle`
takes HTML as a plain string argument rather than fetching it itself — the
fixture strings in the test file are typed by hand, not downloaded. The
network-touching part (`articleExtractor.extract`, which calls `fetch`) is
deliberately *not* unit-tested at all, for the same reason `llmClient`'s
own `fetch` call isn't: it's "real infrastructure wiring," the same
category `db/supabase.ts` has occupied since Volume 03, tested by running
the actual system, not by a unit test pretending to be one.

Put together: one file proves the parsing logic actually works, using the
real library, with zero network access. The other file proves the stage's
own control flow is correct, using a fake, with zero dependency on whether
Readability's real behavior happens to be right that day. Neither file
could substitute for the other — a fake extractor can't catch what Section
5.11 caught; real HTML fixtures can't test what happens when `getItem`
returns an error.

## 5.13 A Second Bug, Found the Same Way the First One Was

Section 5.7 (the previous chapter) ended with a lesson about not trusting
a tool's apparent behavior without checking it directly. This chapter
needed that lesson again, sooner than expected, in a different tool
entirely.

Building this step's request-validation schema required something the
original text-only schema never had to do: express "exactly one of these
two shapes, not a mix" — reject a request that sends `source_url`
alongside `source_type: "text"`, or `text` alongside `source_type:
"article"`. JSON Schema's `oneOf`, combined with `additionalProperties:
false` on each branch, reads like precisely the right tool for this:

```typescript
const createItemBodySchema = {
  oneOf: [textItemBodySchema, articleItemBodySchema],
};
```

A payload mixing both shapes' fields should match neither branch —
`additionalProperties: false` should reject the extra field on whichever
branch it's tested against — and `oneOf` requires exactly one match. It
came back valid anyway. Not "valid with a confusing error" — actually
valid, `201`, item created.

The investigation that followed is worth walking through, because each
step ruled out a specific, plausible suspect before landing on the real
one. First suspect: the schema logic itself, tested against plain `ajv`
(the copy hoisted at the repository's root) — it correctly rejected the
mixed payload. Not the schema, then. Second suspect: a version mismatch —
Fastify doesn't actually use that hoisted `ajv`; it bundles its own,
resolved from inside `@fastify/ajv-compiler`'s own `node_modules`. Testing
*that* exact `ajv` instance, compiled directly, against the same schema
and payload — also correctly rejected it. Not ajv's validation logic
either, in either version. That left one place: not ajv itself, but how
Fastify *configures* the ajv instance it hands requests to. A minimal
reproduction — an actual `Fastify()` app, the real schema, `app.inject()`
— finally reproduced the bug, and printing `request.body` back in the
response showed why: `{"source_type":"text"}`. Both `text` and
`source_url` had been silently removed from the object before validation
ever finished, leaving behind only the one field common to both shapes.

Fastify's ajv compiler defaults to `removeAdditional: true` — an option
that, on its own, sounds reasonable (sanitize unexpected input rather than
reject it). Combined with `oneOf`, it interacts badly: ajv doesn't know
which branch's property set is "the" correct one to keep, since the
payload doesn't unambiguously match either, so it appears to strip
whatever isn't common to all branches — and, in current ajv, the mutation
happens as a side effect *during* the same validation pass that's still
deciding whether the (already-mutated) result should even satisfy the
schema, rather than being consistently applied before or after that
decision. It doesn't reject the sanitized result; it just quietly hands
the handler a smaller object than what was actually sent.

## 5.14 The Bug Was Older Than This Chapter

The natural next question — does this affect the *original*, text-only
schema too, the one that's existed since Phase 0? — had an uncomfortable
answer. Testing the exact original schema, unmodified, against a payload
sending `text` plus one extra field, reproduced the identical pattern: the
extra field vanished, and the request still succeeded.

That schema's own code comment, written back in Volume 03, had said:
"anything else in the body (including `source_url`) is rejected, not
silently dropped." That sentence had been wrong the entire time it existed
— not because anyone tested it and got it wrong, but because nothing had
ever sent a request that would have exposed the gap between what the
schema *looked* like it guaranteed and what it actually did. A test
suite's absence of a failing test isn't the same claim as a feature
working correctly; it can just as easily mean nobody wrote the test that
would have caught it.

The fix is one line, in `backend/src/index.ts`, at the point where the
Fastify instance itself gets created:

```typescript
const app = Fastify({
  logger: true,
  ajv: { customOptions: { removeAdditional: false } },
});
```

`removeAdditional: false` doesn't change what's *possible* to express in a
schema — `additionalProperties: false` already said "reject this." It
changes what Fastify actually *does* when that rule is violated: reject,
instead of quietly repairing the request and letting it through anyway.
The same option needed setting a second time, in `items.test.ts`'s own
`buildTestApp` helper — that file builds its own minimal `Fastify()`
instance for testing the items route in isolation, entirely separate from
`index.ts`'s `buildServer()`, so fixing production code alone would have
left the test suite validating against a differently-configured, and now
inaccurately lenient, ajv instance than the one that actually runs.

The general shape of this lesson, worth carrying forward past this
specific bug: a schema that *reads* as strict is only as strict as the
validator's actual runtime configuration, and that configuration is easy
to never look at directly, because most of the time — as it happened to
here, for every request this endpoint had ever received before this
chapter — the difference between "strict" and "strict-looking, secretly
lenient" simply never gets tested.

## 5.15 What This Sets Up, and What's Deliberately Left Undone

**Two real source types can now flow through the same pipeline
unmodified.** An item's `source_type` decides which stages actually do
anything to it — `extractArticleText` acts only on `article` items,
`generateSummaryAndTags` acts on whichever item, of either type, has
`extracted_text` waiting for it. Neither stage needed to learn about the
other's existence.

**Not built yet, and not guessed at:** JavaScript-rendered pages (this
chapter's extraction is a plain `fetch` — nothing runs a page's own
scripts, so content that only appears after the page executes won't be
seen at all), author/publish-date/hero-image capture (FR-1 mentions all
three; `item` has a column for none of them beyond `title` — a gap that
predates this chapter and isn't closed by it), PDF/image/audio capture and
their own extraction/OCR/transcription stages, and everything past
extraction in the diagram Section 5.1 first drew: embedding, vector
search, chat. Each remains exactly where this project's own architecture
says it should: a real entry waiting to be written, in its own file,
pushed onto an array that — twice now, under real conditions — has proven
it doesn't need to change shape to receive one.

## 5.16 Why the model missed a definition

A saved AI article can mention a Markov decision process far below the introduction. The opening embedding covers at most 3,500 UTF-16 units. The original chat query supplies up to five opening passages of 1,200 characters each. A stronger language model still cannot cite a sentence that never enters its context.

For a question such as “What is a Markov decision process?”, the backend now extracts the term and checks the signed-in owner's ready extracted texts in pages of 12. It matches whole words in order, accepting spaces, line breaks and hyphens. It prioritizes explanatory sentences over index mentions. Up to three matching windows join the semantic candidates, with at most five passages passed to local Qwen. If generation abstains and exactly one direct definition qualifies, the server can quote that sentence with a citation. The quote fallback is disabled on follow-ups.

This is a bounded, on-demand lookup. It can read substantial text from Supabase and stops starting new pages after eight seconds or three direct matches. It does not cover arbitrary paraphrases, unextracted pages or every question form. A passage-level index would scale better. No change to the separate semantic search screen is required.

**Demo.** Ask for the term in a new chat. Expand the cited article and compare the passage with the saved text. The automated fixture puts the definition after 12,000 characters and deliberately returns no vector matches.

## 5.17 Generalization and grounding

Storage, retrieval, and learning change different things. A saved conversation changes database rows. Retrieval selects evidence for a single request. Training changes model weights. SecondBrain currently performs the first two. Searchable chat history remains separate from library evidence.

A test set that reuses every prompt example can conceal failures. In this milestone a mixed-script test exposed lost combining marks in Hindi terms. The fix extends a Unicode character class rather than adding a topic-specific answer. This covers terms in several scripts within supported question formats. It does not guarantee full multilingual understanding.

For evaluation, separate three questions. Did retrieval return the relevant source? Did the model use it accurately? Did the model decline to invent facts when the source omitted the answer? The [local evaluation runner](../docs/frontend-history.md) gives a repeatable first check using new numbers and distractors. Keep a separate set of unseen real-world questions for final evaluation.

## 5.18 Does the answer supply the requested fact?

A passage can establish how many cameras a studio has while saying nothing about their brand. Retrieval found a related passage. A citation identifies the source. A verbatim quote proves that words occur there. The requested property still needs evidence.

Part 7 asks the generator and span selector to check that property. It also rejects a limited class of quantity-only answers to categorical questions. A count with an identifying qualifier can still pass. This English heuristic can miss paraphrases or reject an unusual numeric name. It cannot validate arbitrary claims. No training occurs during these checks.

Replay known failures, preserve positive controls and try held-out topics with different wording. Record retrieval, answer quality and citation correctness separately. Changing only the seed tests variation within a question template.

## 5.19 Multiple questions and evidence

One embedding for two unrelated topics can favour just one topic. Explicit boundaries let the web client retrieve evidence separately. The first supported question anchors a follow-up to its cited source. The latest related question helps resolve a phrase such as “their names”. Earlier questions provide context only. The answer must still come from freshly retrieved passages.

Compare this with one question asking which event happened earlier. Splitting on “and” might destroy the comparison. That task needs evidence for both events and remains a separate evaluation. Track answer correctness and citation completeness independently.

## 5.20 Evidence review and comparison coverage

Consider two notes. A terminal opens in 2014 and another in 2019. Asking which opened first needs both dates. A correct winner with one citation leaves the comparison unverifiable. One document can also contain both facts, so counting citations alone is insufficient.

Part 8 keeps the semantic candidates and looks for missing named subjects in the owner's ready text. The model drafts an answer, then a separate call to the same local model evaluates whether the evidence supplies the requested relation. The server checks quoted text against its labelled passage. It can reject an invented quote even if the model approved it. When both named subjects are detected, the accepted quotes must cover both. The interface still shows the supporting passage so the reader can inspect context.

Three questions guide debugging. Did retrieval find the needed evidence? Did the draft answer the requested property? Did review accept exactly the claims that the sources support? A repeated model can repeat a mistake. Compare error rates and false abstentions on unseen topics, and measure the added wait. The model weights never change in this workflow.

## 5.21 When the system knows enough to calculate

An answer can be absent even when the necessary facts are present. If a note states two counts in the same unit, a program can add them directly. A year difference needs two dates matched to the correct events. Preserve both sources and decline a shortcut when the units, event or subject binding are ambiguous.

A missed attribute can also cause the next turn to fail. A pronoun still points to the established item even if the previous question about it was unanswered. Recheck ownership and current evidence on every turn. Stop reuse when the topic changes or the citation history conflicts.

For ordinary model answers, the backend numbers sentences and asks the reviewer to select IDs. The backend resolves the IDs to actual source text. This reduces output length. Timing measurements separate retrieval, generation and review, so we can tell whether a faster reviewer improves the user's overall wait.

## 5.22 When a shorter reviewer response costs accuracy

The sentence-ID experiment in 5.21 passed its simulated tests. On the Mac the same three supported prompts failed at review across all three seeds. A mock checks how the code interprets a response. It cannot predict the response a real model will produce. Part 8.2 restores full passages and exact quotations while keeping deterministic calculations.

To isolate a regression, hold the evaluation questions fixed and change one stage at a time. Separate a rejected draft from an invalid label or quotation. If the first answer has no citation, subsequent pronoun questions may all fail from that one missing reference. Count those downstream effects separately when debugging.

## 5.23 Finding evidence beyond the opening page

A geography book begins with a preface. Its rainfall table appears in chapter seven. Even a perfect answer model cannot quote the rainfall measurement if retrieval supplies only the preface. First inspect what the model actually received.

The worker cuts extracted text into overlapping windows. Near a boundary, a sentence can survive intact in the next window. The worker stores vectors and character offsets. PostgreSQL counts code points while JavaScript indexes UTF-16 units, so a single emoji can shift every later citation unless the offset is converted.

Search compares each query with the windows. The best window represents each document so one long book cannot occupy every result. Missing passage vectors fall back to the original index. An updated document invalidates stale vectors. A disadvantage is that comparing two chapters of the same book may still require more evidence than one window supplies.

For a follow-up about one short source, the server reloads it under the signed-in owner. A direct reference can save an embedding call. A recognizable marking can provide an exact draft, but the evidence reviewer can still reject it. To diagnose errors, distinguish missing evidence, incorrect generation and rejected verification. Measure each step separately.

## 5.24 Why a passing evaluation can miss a live question

A vector matched to itself checks storage and offsets. A paraphrase has a different vector. A test that supplies the right passage to a reviewer skips the step that finds it. A live conversation also needs a saved citation before a pronoun can refer back to it.

For a short location statement, compare the exact possession with the question and quote the location. A later visible feature is eligible only when the sentence names the same container. For example, a label on a toolbox says nothing about a mark on the shelf. Never use the same text to invent an insurance date. Recheck ownership and the current note on each turn.

## Part 13.1 · Local speech and subtitle export

The worker decodes the first audio track, checks PCM samples and raises quiet peaks by at most four times. Digital silence is rejected before recognition. Whisper runs on a private temporary copy. The worker saves plain text, while the local preview also exports SRT cues. [Mac checks and limits](../docs/part13-1.md).

### 13.1A · Adaptive preview

An opt-in preview groups PCM activity intervals with padding. Mismatched counts or repetitions trigger bounded retries. Keep first-pass alternatives for review and never infer a missing sentence from its context. Normal web jobs remain unchanged.

## Part 13.2 · Video uploads

The worker probes media duration and streams, decodes mono PCM and collects transcript and subtitles in one Whisper pass. It persists timed cues alongside plain text so search can use clean sentences while the player seeks in seconds.

## Part 13.2D · Mobile startup and workspace actions

The catalog preview does not replace the stored document. The worker still extracts and indexes full supported content. Literal text filtering, semantic search, chat evidence and transcript cues serve distinct purposes. A historical answer can retain a cited passage even after the original item is removed. [Installation and acceptance](../docs/part13-2d.md)

## Part 14.1 · Study one saved source

An excerpt is a piece of saved evidence. An explanation is a model interpretation. A generated example can illustrate a concept without having occurred in the source. The model receives one passage through the local Ollama chat API and must produce a concept, explanation, optional example and verbatim quote. A strict response check rejects incomplete output and mismatched quotes. A real quote can still accompany an incorrect interpretation. Compare both carefully. Try a passage with a number and check whether the explanation keeps its units.

## Part 14.2 · Selected-source chat

Ask can use evidence from part of the selection. Compare needs support from every chosen document. One model call drafts an answer and a second reviews support against the cited passages. The server checks literal quotations and coverage. If the review drops even one selected source, Compare abstains. Try selecting two documents and putting a more similar distractor outside the selection. Verify that the distractor never enters the prompt.
