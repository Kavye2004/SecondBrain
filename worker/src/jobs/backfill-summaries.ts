import { loadRootEnv } from "../config/load-env.js";
import { enrichLocally } from "./local-enrichment.js";

loadRootEnv();

async function main() {
  const [userId, scope] = process.argv.slice(2);
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  if (!uuid.test(userId ?? "") || !["articles", "all"].includes(scope)) {
    throw new Error("Expected a user UUID and articles or all.");
  }
  const { supabase } = await import("../db/supabase.js");
  let cursor = "";
  let updated = 0;
  for (;;) {
    let page = supabase.from("item").select("id").eq("user_id", userId)
      .eq("status", "ready").is("summary", null).not("extracted_text", "is", null)
      .order("id").limit(25);
    if (scope === "articles") page = page.eq("source_type", "article");
    if (cursor) page = page.gt("id", cursor);
    const { data, error } = await page;
    if (error || !data) throw new Error("Backfill read failed.");
    for (const item of data) {
      if (await enrichLocally({ itemId: item.id, userId: userId.toLowerCase() })) {
        updated++;
        console.info("Saved summary for", item.id);
      }
      cursor = item.id;
    }
    if (data.length < 25) break;
  }
  console.info("Items updated:", updated);
}

main().catch(() => {
  console.error("Backfill stopped. Check the user UUID, scope (articles or all), Supabase and local Ollama. Retry to resume.");
  process.exitCode = 1;
});
