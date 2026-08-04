import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// `dotenv/config`'s default `.env` resolution is relative to
// `process.cwd()`. That works when a script is run directly from the repo
// root, but any `npm run <script> --workspace=backend` invocation runs
// with `backend/` as the cwd (npm workspaces behavior) — the default
// lookup then silently misses the root `.env` and loads nothing, rather
// than throwing. Resolving the root `.env` path from *this file's own
// location* instead makes the result independent of however the caller
// was invoked.
//
// This file lives at backend/src/config/load-env.ts — three levels below
// the repo root (config/ -> src/ -> backend/ -> root).
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_ENV_PATH = resolve(__dirname, "../../../.env");

let alreadyLoaded = false;

// Single source of truth for loading the repo-root `.env`, shared by every
// backend entrypoint (currently index.ts and db/verify-connection.ts).
// Idempotent — safe to call more than once (e.g. from more than one
// entrypoint in the same process) without re-reading the file or
// overwriting variables that were already set some other way (a real
// deployment environment, for instance).
//
// Callers are responsible for calling this *before* importing anything
// that reads `process.env` at module load time (see db/supabase.ts) —
// calling it isn't itself enough if that import is static, since static
// imports are hoisted and evaluate first. Use a dynamic `import()` at the
// point of actual use if that's a risk in a given file (see
// db/verify-connection.ts and db/items.ts for the existing examples).
export function loadRootEnv(): void {
  if (alreadyLoaded) return;
  loadEnv({ path: ROOT_ENV_PATH });
  alreadyLoaded = true;
}
