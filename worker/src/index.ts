// Loads the repo-root .env regardless of npm workspace cwd (see
// config/load-env.ts — mirrors backend/src/index.ts's own first two lines
// for the identical reason).
import { loadRootEnv } from "./config/load-env.js";
loadRootEnv();

import pino from "pino";
import { startItemProcessingWorker } from "./queue/item-processing.js";

const logger = pino({ name: "worker" });

async function main() {
  const worker = await startItemProcessingWorker();
  logger.info("worker ready — listening for item-processing jobs");

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "shutting down worker");
    // Waits for any in-progress job to finish before closing the Redis
    // connection, rather than dropping it mid-job — BullMQ's own graceful
    // shutdown behavior.
    await worker.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

// Same NODE_ENV guard as backend/src/index.ts, for the same reason: no
// current test imports this file (jobs/process-item.test.ts imports the
// job logic directly, not this entrypoint), but guarding it costs nothing
// and keeps the two entrypoints consistent.
if (process.env.NODE_ENV !== "test") {
  main().catch((err) => {
    logger.error(err, "worker failed to start");
    process.exit(1);
  });
}
