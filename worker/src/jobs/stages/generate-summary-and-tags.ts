import type { ProcessItemJobData } from "@second-brain/shared";
import type { Stage } from "../types.js";
import { itemsRepository, type ItemsRepository } from "../../db/items.js";
import { llmClient, type LLMClient } from "../../llm/client.js";
import pino from "pino";

const logger = pino({ name: "worker:generate-summary-and-tags" });

// The first real entry in PIPELINE_STAGES (process-item.ts) — see that
// file's comment and adr/0009-capture-pipeline-job-architecture.md for how
// this plugs in without changing the orchestration loop around it.
//
// Scope, per PRD Section 8.2 / FR-11: every item gets (a) a 2-3 sentence
// summary and (b) 3-6 auto-generated tags from an LLM. Two things FR-11
// also lists are deliberately NOT implemented here:
//   - (c) "a suggested category/project" — Project is a Phase 2 entity
//     (PRD Section 16); item.project_id has no FK yet and no `project`
//     table exists (DATABASE_SCHEMA.md). There's nothing yet for a
//     suggestion to attach to.
//   - Title generation — FR-11 doesn't ask for one. FR-1's title
//     extraction is specific to URL captures, which POST /items doesn't
//     accept yet (routes/items.ts: source_type is still restricted to
//     "text"). Text items keep `title: null` after this stage runs, same
//     as before it.
// See TASK_CONTEXT.md's Known Issues for both, tracked explicitly rather
// than silently done.
//
// LLM enrichment is OPTIONAL, not required (AI_MEMORY/DECISIONS.md — the
// developer running this without a funded Anthropic API key yet, expected
// to remain the case for an extended period). Everything upstream of this
// stage — capture, article extraction — must keep working with zero LLM
// credentials configured; this stage is where that boundary is enforced.
// When `LLM_API_KEY` isn't set, this is a clean no-op: the item still
// reaches `status: "ready"` (process-item.ts's loop just moves on to
// "nothing left to run, mark ready" — nothing about that orchestration
// needed to change), with `title`/`extracted_text` intact from whatever
// ran before this stage, and `summary`/`tags` left in their existing
// empty/null state. This is genuinely different from every other failure
// this stage can hit (a missing item, a write failure, a bad LLM
// response) — those are real problems with *this specific item* and
// correctly fail the job; an absent API key is a standing fact about the
// deployment, true for every item, and not this item's fault.
//
// `repo` and `llm` are optional, defaulted to the real implementations —
// the same DI shape every service/route/other stage in this codebase
// uses (CODING_STANDARDS.md Testability / Dependency Injection) — so this
// function is unit-testable with fakes for both dependencies, no live
// Supabase project or Anthropic API key required. See
// generate-summary-and-tags.test.ts.
export async function generateSummaryAndTags(
  data: ProcessItemJobData,
  repo: ItemsRepository = itemsRepository,
  llm: LLMClient = llmClient
): Promise<void> {
  // Checked first, before even fetching the item — if there's no LLM to
  // call, the outcome is the same no-op regardless of what state the item
  // is in, so there's nothing worth a database read to find out. Every
  // other guard below (item not found, already summarized, no text yet)
  // stays exactly as it was; this is a new, separate, earlier check, not
  // a replacement for any of them.
  if (!llm.isConfigured()) {
    logger.info(
      { itemId: data.itemId },
      "LLM enrichment skipped: LLM_API_KEY is not configured. " +
        "Item will still reach status \"ready\" with summary/tags left empty."
    );
    return;
  }

  // Re-fetches the item fresh from the DB rather than trusting anything
  // beyond itemId/userId from the job payload — ProcessItemJobData's own
  // comment (shared/src/types/job.ts) says why: never act on a stale
  // snapshot captured when the job was enqueued.
  const { data: item, error } = await repo.getItem(data.itemId, data.userId);

  if (error) {
    throw new Error(error);
  }
  if (!item) {
    throw new Error(`Item ${data.itemId} not found.`);
  }

  // Idempotency guard for BullMQ retries: if a later stage or the final
  // status write ever fails after this one succeeds, a retry re-runs the
  // whole pipeline from the top (process-item.ts's loop has no per-stage
  // checkpointing) — without this check, that would mean paying for a
  // second LLM call to redo work already sitting in the row. PIPELINE_STAGES
  // has exactly one stage today, so this can't yet be hit in practice, but
  // it's the correct, forward-compatible behavior the moment a second
  // stage is added after this one. See adr/0010's Consequences.
  if (item.summary) {
    return;
  }

  // Nothing to send to the LLM for source types whose own extraction
  // stage doesn't exist yet (pdf/image/audio/video — future Phase 1
  // steps, PRD Section 8.2). Text captures always have a non-empty
  // extracted_text by the time a job reaches here (routes/items.ts
  // requires it at creation), so this is a no-op for every item Phase 1
  // can currently create — it's here for forward-compatibility with
  // those future source types, not something today's text items trigger.
  if (!item.extracted_text || item.extracted_text.trim().length === 0) {
    return;
  }

  const { summary, tags } = await llm.generateSummaryAndTags(
    item.extracted_text
  );

  const { error: writeError } = await repo.updateItemContent(data.itemId, {
    summary,
    tags,
  }, data.userId);

  if (writeError) {
    throw new Error(writeError);
  }
}
