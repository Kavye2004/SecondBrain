import type { ProcessItemJobData } from "@second-brain/shared";
import { itemsRepository, type ItemsRepository } from "../db/items.js";

export type ProcessItemResult = { ok: true } | { ok: false; error: string };

// The full future pipeline (PRD Sections 8.2 and 10; ARCHITECTURE.md
// Section 6): extract -> tag/summarize -> embed. None of those stages
// exist yet — this array is intentionally empty. It exists so a future
// step adds a real stage by pushing an async function here, without
// touching the orchestration logic below (the loop, the try/catch, the
// status-transition calls) at all. See
// adr/0009-capture-pipeline-job-architecture.md.
type Stage = (data: ProcessItemJobData) => Promise<void>;
const PIPELINE_STAGES: Stage[] = [];

// One job = one item's full pipeline, start to finish (see the ADR for
// why this is a single job type rather than one BullMQ job per stage).
// Right now, with zero stages, this function's only real job is proving
// the lifecycle itself: a job that reaches here always ends with the
// item's `status` at "ready" or "failed" — never stuck at "processing"
// because this function threw before updating anything.
export async function processItemJob(
  data: ProcessItemJobData,
  repo: ItemsRepository = itemsRepository
): Promise<ProcessItemResult> {
  try {
    for (const stage of PIPELINE_STAGES) {
      await stage(data);
    }

    const { error } = await repo.updateItemStatus(data.itemId, "ready");
    if (error) {
      throw new Error(error);
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);

    // Best-effort, genuinely: wrapped in its own try/catch so that even if
    // *this* write throws, the original error below is still what gets
    // returned — a failure while recording a failure must never mask the
    // failure that caused it. If both writes fail, the item is left at
    // "processing" indefinitely. That gap is real and currently
    // unmitigated — no reconciliation sweep exists yet to find items stuck
    // this way (see DATABASE_SCHEMA.md's Known Limitations and the ADR's
    // Consequences). Not silently swallowed either way — the original
    // error is still what gets returned and, via the BullMQ worker,
    // logged and recorded as the job's own failure reason.
    try {
      await repo.updateItemStatus(data.itemId, "failed");
    } catch {
      // Nothing more to do here — see comment above.
    }

    return { ok: false, error: message };
  }
}
