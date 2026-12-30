import type { ProcessItemJobData } from "@second-brain/shared";
import { enrichLocally } from "../local-enrichment.js";
import { itemsRepository, type ItemsRepository } from "../../db/items.js";
import { llmClient, type LLMClient } from "../../llm/client.js";
import pino from "pino";

const logger = pino({ name: "worker:generate-summary-and-tags" });

export async function generateSummaryAndTags(
  data: ProcessItemJobData,
  repo: ItemsRepository = itemsRepository,
  llm: LLMClient = llmClient
): Promise<void> {
  if (process.env.LOCAL_SUMMARIES === "1") {
    try {
      await enrichLocally(data);
    } catch {
      logger.warn({ itemId: data.itemId }, "Local summary unavailable. Retry later with backfill-summaries.");
    }
    return;
  }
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
  if (item.summary_manual ? item.tags_manual || item.tags.length : item.summary) {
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
