import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// `dotenv/config`'s default `.env` resolution is relative to `process.cwd()`.
// That works when this script is run from the repo root, but
// `npm run verify:db --workspace=backend` runs it with `backend/` as the
// cwd (npm workspaces behavior), so the default lookup silently misses the
// root `.env` and finds nothing there instead. Resolve the root `.env` path
// from this file's own location instead, so it's independent of however the
// script was invoked.
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_ENV_PATH = resolve(__dirname, "../../../.env"); // db/ -> src/ -> backend/ -> repo root
loadEnv({ path: ROOT_ENV_PATH });

// `supabase.ts` reads SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY from
// process.env at module load time (and throws immediately if they're
// missing). Static `import` statements are hoisted and evaluate before any
// other top-level code in this file, including the loadEnv() call above --
// so importing it statically here would read process.env before loadEnv()
// ever ran, reproducing the exact bug this file exists to fix. A dynamic
// import(), evaluated at the point main() actually calls it, runs after
// loadEnv() has already populated process.env.
async function main() {
  const { supabase } = await import("./supabase.js");

  const { error, count } = await supabase
    .from("item")
    .select("*", { count: "exact", head: true });

  if (error) {
    console.error("Could not query the `item` table:", error.message);
    console.error(
      "If this says the table doesn't exist, run the migration first: " +
        "database/migrations/0001_create_item_table.sql (see database/README.md)."
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `Connected to Supabase. \`item\` table exists (${count ?? 0} row(s)).`
  );
}

main();
