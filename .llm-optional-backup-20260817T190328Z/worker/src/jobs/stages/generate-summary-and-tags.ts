import type { ProcessItemJobData } from "@second-brain/shared";
import type { Stage } from "../types.js";
import { itemsRepository, type ItemsRepository } from "../../db/items.js";
import { llmClient, type LLMClient } from "../../llm/client.js";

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
  // Re-fetches the item fresh from the DB rather than trusting anything
  // beyond itemId/userId from the job payload — ProcessItemJobData's own
  // comment (shared/src/types/job.ts) says why: never act on a stale
  // snapshot captured when the job was enqueued.
  const { data: item, error } = await repo.getItem(data.itemId);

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
  });

  if (writeError) {
    throw new Error(writeError);
  }
}
