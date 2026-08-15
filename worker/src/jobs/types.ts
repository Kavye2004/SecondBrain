import type { ProcessItemJobData } from "@second-brain/shared";

// Split into its own file, rather than declared inline in process-item.ts
// (where it lived when PIPELINE_STAGES was still empty), because a real
// stage now needs to import this type — e.g.
// jobs/stages/generate-summary-and-tags.ts — and process-item.ts needs to
// import that stage. Declaring Stage inside process-item.ts would make
// that a circular import (process-item.ts -> stages/*.ts -> process-item.ts
// for the type). A separate, dependency-free types.ts avoids the cycle
// entirely. See process-item.ts and ARCHITECTURE.md Section 7.
export type Stage = (data: ProcessItemJobData) => Promise<void>;
