import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// Mirrors backend/src/config/load-env.ts exactly, for the exact same
// reason: `dotenv/config`'s default `.env` resolution is relative to
// `process.cwd()`, which is `worker/` (not the repo root) under
// `npm run <script> --workspace=worker`. This is a second copy of the
// same ~20-line file rather than a shared module, because `shared/` is
// types-only (ARCHITECTURE.md Section 2, CODING_STANDARDS.md Folder
// Conventions) — putting a runtime function there would be a bigger
// architectural exception than duplicating this file once. See
// adr/0009-capture-pipeline-job-architecture.md's Consequences.
//
// This file lives at worker/src/config/load-env.ts — the same three
// levels below the repo root as backend's copy (config/ -> src/ ->
// worker/ -> root), so the relative path is identical.
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_ENV_PATH = resolve(__dirname, "../../../.env");

let alreadyLoaded = false;

// Idempotent — safe to call more than once without re-reading the file or
// overwriting variables already set some other way (a real deployment
// environment, for instance). Callers must call this *before* importing
// anything that reads `process.env` at module load time (see
// db/supabase.ts) — a static import elsewhere would run before this ever
// executes, since static imports are hoisted. Use a dynamic `import()` at
// the point of actual use if that's a risk (see db/items.ts).
export function loadRootEnv(): void {
  if (alreadyLoaded) return;
  loadEnv({ path: ROOT_ENV_PATH });
  alreadyLoaded = true;
}
