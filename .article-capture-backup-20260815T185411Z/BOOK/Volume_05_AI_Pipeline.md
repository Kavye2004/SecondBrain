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
