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

// Service-role client — backend/worker only. This key bypasses Row Level
// Security, so it must never be sent to or used from `frontend/`
// (ARCHITECTURE.md Section 2: frontend never talks to the database
// directly; CODING_STANDARDS.md Security Standards).
export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
  },
});
