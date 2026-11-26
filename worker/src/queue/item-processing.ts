import type { ProcessItemJobData, QueueName } from "@second-brain/shared";
import { UnrecoverableError, Worker } from "bullmq";
// Named import, not the default export — see
// backend/src/queue/item-processing.ts's comment on this same line for why.
import { Redis as IORedis } from "ioredis";
import pino from "pino";
import { processItemJob } from "../jobs/process-item.js";

// Must match backend/src/queue/item-processing.ts's own copy of this
// constant character-for-character — see that file's comment, and
// shared/src/types/job.ts.
const ITEM_PROCESSING_QUEUE: QueueName = "item-processing";

const logger = pino({ name: "worker:item-processing" });

// Not unit-tested directly, by design — this is the "real infrastructure
// wiring" layer (a live BullMQ Worker bound to a live Redis connection),
// the same category as backend/src/db/supabase.ts or
// backend/src/queue/item-processing.ts's own getQueue(). The actual
// business logic it delegates to, processItemJob, is fully unit-tested in
// jobs/process-item.test.ts without needing Redis or Supabase at all —
// see CODING_STANDARDS.md Testability / Dependency Injection.
export async function startItemProcessingWorker() {
  const REDIS_URL = process.env.REDIS_URL;
  if (!REDIS_URL) {
    throw new Error(
      "Missing REDIS_URL. Copy .env.example to .env at the repo root and " +
        "fill in a Redis connection string."
    );
  }

  // Same BullMQ requirement as the producer side — see
  // backend/src/queue/item-processing.ts's comment on this option.
  const connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });

  const worker = new Worker<ProcessItemJobData>(
    ITEM_PROCESSING_QUEUE,
    async (job) => {
      const result = await processItemJob(job.data);
      if (!result.ok) {
        // Throwing is what makes BullMQ itself record this job as failed
        // (attempts used, `failedReason`, the "failed" event below) —
        // separate from, and in addition to, the item's own `status`
        // column already having been set to "failed" inside
        // processItemJob. BullMQ's bookkeeping is what a future
        // retry/monitoring feature would build on; the item's `status`
        // column is what the rest of this app actually reads.
        if (result.retryable === false) throw new UnrecoverableError(result.error);
        throw new Error(result.error);
      }
    },
    {
      connection,
      // Conservative default for a single-user MVP with no AI-call cost
      // controls built yet (PRD Section 17) — revisit once real stages
      // exist and there's an actual reason to run more than one at once.
      concurrency: 1,
    }
  );

  worker.on("completed", (job) => {
    logger.info({ jobId: job.id, itemId: job.data.itemId }, "item processed");
  });

  worker.on("failed", (job, err) => {
    logger.error(
      { jobId: job?.id, itemId: job?.data.itemId, err: err.message },
      "item processing failed"
    );
  });

  return worker;
}
