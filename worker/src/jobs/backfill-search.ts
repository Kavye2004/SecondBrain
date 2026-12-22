import { loadRootEnv } from "../config/load-env.js";
import { indexItemText } from "./index-item-for-search.js";
import { searchEnabled } from "@second-brain/shared/src/embeddings.mjs";

loadRootEnv();

async function main() {
  const userId = process.argv[2];
  if (!userId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error("Usage: npm run backfill:search -w worker -- <Supabase user UUID>");
  }
  if (!searchEnabled()) throw new Error("Set SEMANTIC_SEARCH_ENABLED=1 before backfilling.");
  const { supabase } = await import("../db/supabase.js");
  const limit = 25;
  let cursor: string | undefined;
  let indexed = 0, failed = 0, scanned = 0;

  for (;;) {
    let page = supabase.from("item").select("id, extracted_text").eq("user_id", userId)
      .eq("status", "ready").not("extracted_text", "is", null).order("id").limit(limit);
    if (cursor) page = page.gt("id", cursor);
    const { data, error } = await page;
    if (error || !data) throw new Error("Could not read items for search backfill.");
    for (const item of data) {
      scanned++;
      try {
        if (await indexItemText({ itemId: item.id, userId }, item.extracted_text)) indexed++;
      } catch (error) {
        failed++;
        console.warn("Indexing failed at item", scanned, error instanceof Error ? error.message : "unknown error");
      }
    }
    if (data.length < limit) break;
    cursor = data.at(-1)?.id;
  }
  console.info({scanned, indexed, failed});
  if (failed) process.exitCode = 1;
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Search backfill failed.");
  process.exitCode = 1;
}
