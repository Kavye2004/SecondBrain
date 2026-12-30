import type { Item, ProcessItemJobData } from "@second-brain/shared";
import { localSummary } from "../llm/local-summary.js";
import { itemsRepository } from "../db/items.js";

async function writeMissing(item: Item, summary: string, tags: string[]) {
  const { supabase } = await import("../db/supabase.js");
  const update = supabase.from("item")
    .update(item.summary_manual ? { tags } : item.tags.length ? { summary } : { summary, tags })
    .eq("id", item.id).eq("user_id", item.user_id);
  if (item.summary_manual) update.eq("summary_manual", true);
  else update.is("summary", null);
  // Do not overwrite tags added during model inference.
  if (!item.tags.length) update.eq("tags", "{}");
  const { data, error } = await update.select("id").maybeSingle();
  if (error) throw new Error("Cannot write summary.");
  return Boolean(data);
}

export async function enrichLocally(
  job: ProcessItemJobData,
  read = itemsRepository.getItem,
  write = writeMissing,
  summarize = localSummary,
) {
  const { data: item, error } = await read(job.itemId, job.userId);
  if (error || !item || item.user_id !== job.userId || item.id !== job.itemId) {
    throw new Error("Cannot read the requested item.");
  }
  if (!item.extracted_text?.trim()) return false;
  if (item.summary_manual ? item.tags_manual || item.tags.length : item.summary !== null) return false;
  const result = await summarize(item.extracted_text);
  return write(item, result.summary, result.tags);
}
