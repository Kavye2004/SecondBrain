import "dotenv/config";
import pino from "pino";

const logger = pino({ name: "worker" });

// Phase 0: package wiring only. Real BullMQ queues/workers (extraction, OCR,
// transcription, tagging, embedding — see ARCHITECTURE.md Section 7) are
// built in Phase 1, once there's an actual processing pipeline to run.
// Deliberately not connecting to Redis yet: there's nothing to process, and
// this file should be able to run standalone (`npm run dev --workspace=worker`)
// without requiring Redis to be up during Phase 0 scaffolding.

logger.info("scaffold ready — no queues registered yet (Phase 1)");
