import { loadRootEnv } from "../config/load-env.js";

// `supabase.ts` reads SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY from
// process.env at module load time (and throws immediately if they're
// missing). Static `import` statements are hoisted and evaluate before any
// other top-level code in this file, including the loadRootEnv() call
// below — so importing it statically here would read process.env before
// loadRootEnv() ever ran, reproducing the exact bug this file exists to
// guard against. A dynamic import(), evaluated at the point main() actually
// calls it, runs after loadRootEnv() has already populated process.env.
loadRootEnv();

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
