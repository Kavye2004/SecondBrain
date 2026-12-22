import { splitPassages, encodePassages } from "./passages.js";
import { createHash } from "node:crypto";
import type { ProcessItemJobData } from "@second-brain/shared";
import { embedText, searchEnabled } from "@second-brain/shared/src/embeddings.mjs";
import pino from "pino";
import { itemsRepository } from "../db/items.js";

const logger = pino({ name: "worker:semantic-search" });

export async function indexItemText(job: ProcessItemJobData, text: string | null): Promise<boolean> {
  if (!text?.trim()) return false;
  const { supabase } = await import("../db/supabase.js");
  const contentHash = createHash("md5").update(text).digest("hex");
  const { data: previous, error: readError } = await supabase
    .from("item_search_embedding").select("content_hash").eq("item_id", job.itemId).maybeSingle();
  if (readError) throw new Error("Could not check the existing search index.");
  const fresh = previous?.content_hash === contentHash;
  if (!fresh) {
    const embedding = await embedText(text, "document");
    const { data, error } = await supabase.rpc("store_item_search_embedding", {
      p_user_id: job.userId, p_item_id: job.itemId, p_content_hash: contentHash,
      p_embedding: JSON.stringify(embedding),
    });
    if (error) throw new Error("Could not save the search embedding.");
    if (!data) return false;
  }
  const chunks = splitPassages(text);
  if (!chunks.length) return !fresh;
  const { count, error: countError } = await supabase.from("item_passage")
    .select("pos", { count: "exact", head: true }).eq("item_id", job.itemId).eq("content_hash", contentHash);
  if (countError) throw Error("Cannot read passage count. Check migration 0013.");
  if (count === chunks.length) return !fresh;
  const { data, error } = await supabase.rpc("replace_passages", {
    p_owner: job.userId, p_item: job.itemId, p_hash: contentHash,
    p_rows: await encodePassages(chunks),
  });
  if (error) throw Error("Could not save passages.");
  return data === true;
}

export async function indexItemForSearch(job: ProcessItemJobData): Promise<void> {
  if (!searchEnabled()) return;
  try {
    const { data, error } = await itemsRepository.getItem(job.itemId, job.userId);
    if (error || !data || data.user_id !== job.userId) throw new Error("Could not load the owner-scoped item.");
    await indexItemText(job, data.extracted_text);
  } catch (error) {
    logger.warn({ itemId: job.itemId, err: error }, "Search indexing deferred. Run the search backfill after fixing the error.");
  }
}
