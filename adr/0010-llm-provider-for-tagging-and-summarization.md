# ADR-0010: LLM Provider and Integration Approach for Item Tagging & Summarization

## Status

Accepted

## Date

2026-08-12

## Context

`worker/src/jobs/process-item.ts`'s `PIPELINE_STAGES` array existed, deliberately empty, from the capture pipeline foundation step (`adr/0009-capture-pipeline-job-architecture.md`) onward — a typed extension point waiting for its first real entry. PRD Section 8.2 (functional requirement FR-11) specifies that every captured item should get, from an LLM: (a) a 2-3 sentence summary, (b) 3-6 auto-generated tags, and (c) a suggested category/project. `AI_MEMORY/DECISIONS.md` Decision #3 had already settled that this would use a hosted LLM API rather than a self-hosted model ("Claude/GPT for chat+tagging, Whisper API for transcription"), but left the specific provider, model, and integration mechanism open — there was nothing to decide concretely until a stage that actually needed to call one existed. This is that stage.

`AI_MEMORY/ARCHITECTURE.md` Section 6 (AI Pipeline) explicitly deferred this too: "Fill in concrete model/provider choices here once `DECISIONS.md` locks them in." `.env.example` already reserved an `LLM_API_KEY` variable, generic across providers, marked "not used until the processing pipeline is built."

## Problem

Which LLM provider and model should generate item summaries and tags, and how should the worker call it — via a vendor SDK, or a direct HTTP integration?

## Decision

The real `generateSummaryAndTags` stage (`worker/src/jobs/stages/generate-summary-and-tags.ts`) calls the Anthropic Messages API (`https://api.anthropic.com/v1/messages`) directly over HTTP, using Node's built-in global `fetch` — no `@anthropic-ai/sdk` package, no other new npm dependency. It defaults to `claude-haiku-4-5-20251001`, a fast, inexpensive model appropriate for a bounded summarize-and-tag task, overridable via a new optional `LLM_MODEL` environment variable for whoever runs this later and wants a different model without a code change. The stage sends a system prompt instructing the model to return only a JSON object of the shape `{"summary": string, "tags": string[]}`, and a dedicated, independently-unit-tested function (`parseSummaryAndTagsResponse`) parses and validates that response — including a defensive strip of a markdown code fence, in case the model wraps its JSON in one despite being told not to.

Input text is truncated to 12,000 characters before being sent to the API, as a simple, explicit cost-control measure (PRD Section 17 names "AI API costs could add up" as a real risk). The stage itself is idempotent against BullMQ retries: if `item.summary` is already set when the stage runs, it returns immediately without calling the LLM again.

The `LLMClient` interface this stage depends on (`generateSummaryAndTags(text): Promise<{summary, tags}>`) is a narrow, injectable interface with a real implementation — the same repository-pattern shape (`ARCHITECTURE.md` Section 10) already used for `db/items.ts` and `db/auth.ts` — so the stage is unit-testable against a fake `LLMClient` with no live API key, per `CODING_STANDARDS.md`'s Testing Standards.

## Alternatives Considered

### `@anthropic-ai/sdk` (the official Anthropic Node SDK)

Would provide typed request/response objects, built-in retry-with-backoff, and streaming support out of the box. Rejected for this step specifically because the task is a single, non-streaming, JSON-in/JSON-out call — everything the SDK adds beyond that (streaming, multi-turn conversation helpers, typed tool-use blocks) is unused weight for this stage. The Dependency Policy (`CODING_STANDARDS.md`'s spirit, and this project's repeated practice — see Decision #11 rejecting a validation library, Decision #9 rejecting an ORM) prefers the smaller, more boring choice absent a concrete reason for the larger one. A `fetch` call against a well-documented, stable REST endpoint is a small enough surface that hand-rolling it costs little. This may not remain the right call once the chat/RAG feature (PRD Section 10) needs multi-turn conversations and streaming responses — worth revisiting then, not before.

### OpenAI's API (GPT models)

Decision #3 explicitly left "Claude/GPT" open. OpenAI's API would have worked equally well for this specific task — a JSON-shaped summarize-and-tag call isn't a place where one provider has a decisive edge over the other. Anthropic was chosen because this project's own AI-assisted build process already runs on Claude (every session of this project's development has been Claude-assisted, per `.meta/README.md` and `adr/0007-documentation-driven-development.md`), making it the more boring, already-understood choice for the developer, with one fewer vendor account and API surface to manage for a single-developer project. This is a soft preference, not a technical requirement — nothing about FR-11's task depends on a specific provider, and swapping providers later means changing this one file's request/response shape, not a wider redesign.

### A larger, more capable default model (e.g., a flagship-tier Claude model)

Would likely produce marginally better summaries and tag choices. Rejected as the default for this specific stage: FR-11's task (a short summary, a handful of tags) doesn't need a flagship model's reasoning depth, and PRD Section 17 flags cost as a real, named risk for a project expected to process many personal items over time. A fast, inexpensive model is the more defensible default; `LLM_MODEL` exists specifically so this can be overridden per-deployment without a code change if quality ever proves insufficient.

## Consequences

This is the first place in the codebase that makes a real, billed network call to an external AI provider — previously, "AI Pipeline" was entirely aspirational (`ARCHITECTURE.md` Section 6's diagram, not yet backed by any code). It establishes the pattern (injectable client interface, direct HTTP over an SDK, env-var-driven model selection, a pure/testable response-parsing function kept separate from the network call itself) that the next Phase 1 AI stages (extraction, OCR, transcription) and the later chat/RAG feature will likely follow or explicitly deviate from — each future stage should reference this ADR when deciding whether to reuse or diverge from this shape. It also means `LLM_API_KEY` is now load-bearing (same transition `REDIS_URL` made in `adr/0009`) — every `process-item` job for a text item now depends on it being set and valid, not just reserved for later. A missing or invalid key fails that job (caught by `processItemJob`'s existing error handling, item marked `"failed"`, BullMQ records the job as failed and retries per its existing policy) rather than silently skipping the stage.

## Tradeoffs

**Benefits:**
- Zero new runtime dependencies — `fetch` is already available (Node ≥20, this project's `engines` requirement).
- The stage's substantive logic (JSON parsing, shape validation, tag normalization) is fully unit-tested without any network mocking infrastructure, by keeping it in a separate, pure function from the `fetch` call itself.
- A configurable model (`LLM_MODEL`) means a cost/quality tradeoff decision doesn't require a code change to revisit.

**Drawbacks:**
- No SDK-provided retry/backoff *within* a single call — a transient network error fails the whole stage, relying entirely on BullMQ's own job-level retry (`attempts: 3`, per Decision #13) rather than a finer-grained in-request retry. Acceptable at this project's current scale; revisit if transient failures turn out to be common enough to matter.
- Hand-rolled request/response typing means no compile-time guarantee the Anthropic API's actual response shape matches what this code expects — mitigated by runtime validation (`parseSummaryAndTagsResponse` throws on anything unexpected, causing a clean, visible job failure rather than writing garbage to the database), but a real API response shape change would surface as a runtime failure, not a build-time one.
- Truncating input at 12,000 characters is an un-measured, "reasonable guess" limit, the same category as Decision #13's untuned retry policy — a genuinely long captured article gets a summary based on only its first ~12,000 characters. No chunking or map-reduce summarization exists to handle longer inputs properly; tracked as a known gap, not silently accepted as ideal behavior.

## Related ADRs

Builds directly on [ADR-0009](0009-capture-pipeline-job-architecture.md) (the `PIPELINE_STAGES` extension point this is the first entry in). No ADR supersedes or is superseded by this one.

## References

`AI_MEMORY/DECISIONS.md` Decision #3 (hosted LLM APIs, provider left open) and Decision #14 (this decision's chronological log entry). `AI_MEMORY/ARCHITECTURE.md` Section 6 (AI Pipeline). PRD Section 8.2 (FR-11) and Section 17 (cost risk). `worker/src/llm/client.ts` and `worker/src/jobs/stages/generate-summary-and-tags.ts` for the implementation. Anthropic's Messages API reference: https://docs.claude.com/en/api/messages.
