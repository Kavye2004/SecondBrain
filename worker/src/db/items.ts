import type { Item, ItemStatus } from "@second-brain/shared";

export interface DbResult<T> {
  data: T | null;
  error: string | null;
}

// Narrow on purpose, mirroring backend/src/db/items.ts's shape and
// reasoning exactly (CODING_STANDARDS.md Testability / Dependency
// Injection) — but a smaller, different interface: the worker only ever
// needs to flip an item's status, never to insert or list items (that's
// the API backend's job). This file is deliberately not imported from
// backend/, and backend/src/db/items.ts is deliberately not imported from
// here — see db/supabase.ts's comment for why. Duplicating this small a
// shape is a smaller cost than coupling two packages meant to be
// independently deployable.
// `getItem` and `updateItemContent` were added alongside this project's
// first real pipeline stage (jobs/stages/generate-summary-and-tags.ts) —
// see adr/0009-capture-pipeline-job-architecture.md's Consequences, which
// anticipated stages needing to "look up their own item and re-derive
// context from Postgres" (shared/src/types/job.ts's own comment on
// ProcessItemJobData says the same). Kept just as narrow as
// updateItemStatus below: exactly the two operations a content-writing
// stage needs, nothing from the wider Supabase client surface.
export interface ItemContentUpdate {
  summary: string;
  tags: string[];
}

// Added alongside this project's second real pipeline stage
// (jobs/stages/extract-article-text.ts) — the same narrow shape as
// ItemContentUpdate above: exactly the two fields that stage produces,
// nothing else. `title` is nullable because Readability doesn't always
// find one; `extracted_text` is not, because the stage itself already
// treats "no text extracted" as a failure (see that file) rather than
// writing an empty result.
export interface ItemExtractionUpdate {
  video_cues?: Item["video_cues"];
  title: string | null;
  extracted_text: string;
}

export interface ItemsRepository {
  updateItemStatus(itemId: string, status: ItemStatus, userId: string): Promise<DbResult<Item>>;
  getItem(itemId: string, userId: string): Promise<DbResult<Item>>;
  updateItemContent(
    itemId: string,
    content: ItemContentUpdate,
    userId: string
  ): Promise<DbResult<Item>>;
  updateItemExtraction(
    itemId: string,
    extraction: ItemExtractionUpdate,
    userId: string,
    onlyIfTextMissing?: boolean
  ): Promise<DbResult<Item>>;
}

// `./supabase.js` is imported dynamically inside the method, not statically
// at the top of this file, for the same reason backend/src/db/items.ts
// documents: merely importing this module (which happens every time
// jobs/process-item.ts loads, including in the test suite) must never
// trigger supabase.ts's import-time env-var check.
export const itemsRepository: ItemsRepository = {
  async updateItemStatus(itemId, status, userId) {
    const { supabase } = await import("./supabase.js");
    const { data, error } = await supabase
      .from("item")
      .update({ status })
      .eq("id", itemId)
      .eq("user_id", userId)
      .select()
      .single();

    return { data: (data as Item) ?? null, error: error?.message ?? null };
  },

  async getItem(itemId, userId) {
    const { supabase } = await import("./supabase.js");
    const { data, error } = await supabase
      .from("item")
      .select("*")
      .eq("id", itemId)
      .eq("user_id", userId)
      .single();

    return { data: (data as Item) ?? null, error: error?.message ?? null };
  },

  async updateItemContent(itemId, content, userId) {
    const { supabase } = await import("./supabase.js");
    const { data, error } = await supabase
      .from("item")
      .update({ summary: content.summary, tags: content.tags })
      .eq("id", itemId)
      .eq("user_id", userId)
      .select()
      .single();

    return { data: (data as Item) ?? null, error: error?.message ?? null };
  },

  async updateItemExtraction(itemId, extraction, userId, onlyIfTextMissing) {
    const { supabase } = await import("./supabase.js");
    const update = supabase.from("item")
      .update({
        ...(extraction.video_cues ? { video_cues: extraction.video_cues } : { title: extraction.title }),
        extracted_text: extraction.extracted_text,
      })
      .eq("id", itemId)
      .eq("user_id", userId);
    const { data, error } = onlyIfTextMissing
      ? await update.in("source_type", ["pdf", "image", "audio", "video"]).is("extracted_text", null).select().maybeSingle()
      : await update.select().single();
    return { data: (data as Item) ?? null, error: error?.message ?? null };
  },
};
