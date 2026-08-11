import type { JobType, ProcessItemJobData, QueueName } from "@second-brain/shared";
import { loadRootEnv } from "../config/load-env.js";

// Defensive, redundant call to the SAME idempotent function index.ts
// already calls at startup — NOT a second environment-loading mechanism.
// Mirrors db/verify-connection.ts's own established pattern: don't rely on
// some other file (index.ts) having already loaded `.env` before this
// file's own code runs; call loadRootEnv() here too. It no-ops after the
// first successful call in the process (see config/load-env.ts's
// `alreadyLoaded` flag), so this costs nothing once `.env` is already
// loaded, and removes any dependency on *whether* index.ts's own call
// happened first — see AI_MEMORY/CHANGELOG.md's August 11, 2026 entry for
// the incident this defends against.
loadRootEnv();

// Must match worker/src/queue/item-processing.ts's own copy of this
// constant character-for-character, or enqueued jobs are silently never
// picked up (a BullMQ Worker only receives jobs added to the exact same
// queue name on the same Redis instance). Both copies are typed against
// `QueueName`/`JobType` from `shared/` specifically so a typo in either
// file fails to typecheck instead of failing silently at runtime — see
// shared/src/types/job.ts and adr/0009-capture-pipeline-job-architecture.md.
const ITEM_PROCESSING_QUEUE: QueueName = "item-processing";
const PROCESS_ITEM_JOB: JobType = "process-item";

export interface EnqueueResult {
  ok: boolean;
  error?: string;
}

// Narrow on purpose, mirroring db/items.ts's and db/auth.ts's shape
// (CODING_STANDARDS.md Testability / Dependency Injection) even though
// this isn't Postgres access: the same underlying problem — a real
// backing service that isn't available during `npm test` — gets the same
// fix. `services/items.ts` depends on this interface, not on BullMQ
// directly, so it's unit-testable with a plain fake object.
export interface ItemProcessingQueue {
  enqueueProcessItem(data: ProcessItemJobData): Promise<EnqueueResult>;
}

// `bullmq`/`ioredis` are imported dynamically, inside getQueue() below —
// not statically at the top of this file — mirroring db/supabase.ts's and
// db/items.ts's established pattern exactly (see their comments). This
// keeps bullmq/ioredis's own module evaluation out of routes/items.ts's
// static import graph entirely: merely importing this file (which happens
// every time services/items.ts loads) never triggers it. Combined with
// the loadRootEnv() call above, this removes any dependency on *when*,
// relative to index.ts's own top-level code, this file happens to be
// evaluated — the same guarantee db/supabase.ts already relies on.
let cachedQueue: import("bullmq").Queue<ProcessItemJobData> | null = null;

async function getQueue(): Promise<import("bullmq").Queue<ProcessItemJobData>> {
  if (cachedQueue) return cachedQueue;

  const REDIS_URL = process.env.REDIS_URL;
  if (!REDIS_URL) {
    throw new Error(
      "Missing REDIS_URL. Copy .env.example to .env at the repo root and " +
        "fill in a Redis connection string."
    );
  }

  // Named exports, not the default export: under this project's
  // `moduleResolution: NodeNext`, ioredis's default export type loses its
  // construct signature (a known interop quirk between ioredis's CJS
  // build and NodeNext's type resolution) even though the *runtime*
  // default export works fine. The named `Redis` export doesn't have this
  // problem and is the exact same class — see ioredis's own
  // `built/index.d.ts`, which re-exports the identical class both ways.
  const [{ Queue }, { Redis: IORedis }] = await Promise.all([
    import("bullmq"),
    import("ioredis"),
  ]);

  // BullMQ requires `maxRetriesPerRequest: null` on any connection it's
  // given directly — it manages retries for its own blocking commands
  // itself, and ioredis's default retry behavior conflicts with that.
  // Documented BullMQ requirement, not a stylistic choice.
  const connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });

  cachedQueue = new Queue<ProcessItemJobData>(ITEM_PROCESSING_QUEUE, {
    connection,
    defaultJobOptions: {
      // Conservative and deliberately not tuned yet — there's no real
      // processing stage yet to have observed actual failure modes for.
      // This satisfies PRD Section 9's "should be retryable, not silently
      // dropped" with a boring default; revisit once a real stage
      // (extraction, an LLM call) shows what policy it actually needs.
      attempts: 3,
      backoff: { type: "exponential", delay: 1000 },
      // Bounded history so Redis doesn't grow without limit over the life
      // of a long-running personal project.
      removeOnComplete: { count: 1000 },
      removeOnFail: { count: 5000 },
    },
  });

  return cachedQueue;
}

export const itemProcessingQueue: ItemProcessingQueue = {
  async enqueueProcessItem(data) {
    try {
      const queue = await getQueue();
      await queue.add(PROCESS_ITEM_JOB, data);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
};
