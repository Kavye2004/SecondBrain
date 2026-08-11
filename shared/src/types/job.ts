// Matches AI_MEMORY/ARCHITECTURE.md Section 7 (Queue System) and PRD
// Section 10's capture flow. This is Phase 1 foundation only — see
// adr/0009-capture-pipeline-job-architecture.md — the queue and job type
// exist so `POST /items` can enqueue work and `worker/` can pick it up,
// but the actual processing stages (extraction, OCR, transcription,
// tagging, embedding) are not implemented yet.
//
// `QueueName` and `JobType` are string literal TYPES, not runtime
// constants, on purpose: `shared/` is types-only (ARCHITECTURE.md Section
// 2, CODING_STANDARDS.md Folder Conventions — the only sanctioned coupling
// between frontend/backend/worker is types, not runtime values). Each
// package that needs the actual string declares its own local `const`
// typed against these — e.g. `const ITEM_PROCESSING_QUEUE: QueueName =
// "item-processing";` in both backend/src/queue/item-processing.ts and
// worker/src/queue/item-processing.ts. If either copy is ever typo'd, or
// if this type is narrowed to a different literal, both call sites fail
// to *typecheck* — a compile-time guardrail against the two packages
// silently drifting apart on a string they must agree on exactly, without
// shared/ exporting a runtime value.
export type QueueName = "item-processing";
export type JobType = "process-item";

// Deliberately minimal: everything a job needs to look up its own item and
// re-derive context from Postgres, nothing duplicated from the item row
// itself (title, extracted_text, etc.) — the job always reads current
// state at process time, rather than risk acting on a stale snapshot
// captured when the job was enqueued.
export interface ProcessItemJobData {
  itemId: string;
  userId: string;
}
