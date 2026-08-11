import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy .env.example to " +
      ".env at the repo root and fill in your Supabase project credentials " +
      "(Project Settings → API in the Supabase dashboard)."
  );
}

// Worker's own service-role client — deliberately not imported from
// backend/src/db/supabase.ts, and vice versa. PROJECT_PRINCIPLES.md's
// Modular Architecture: "worker/ never serves HTTP — it only consumes
// queue jobs" and "each package should be replaceable on its own without
// the others needing to change." Importing backend's client (or its
// db/items.ts) here would couple two packages that are meant to be
// independently deployable — see adr/0009-capture-pipeline-job-architecture.md.
//
// Same bypasses-Row-Level-Security caveat as backend's copy applies here:
// this key must never reach `frontend/` or anything shipped to a browser.
export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
  },
});
