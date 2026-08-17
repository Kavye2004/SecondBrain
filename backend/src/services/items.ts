import { itemsRepository, type ItemsRepository, type NewItemRow } from "../db/items.js";
import { itemProcessingQueue, type ItemProcessingQueue } from "../queue/item-processing.js";
import type { CreateItemInput, Item } from "@second-brain/shared";

// `enqueueError` is present only when the insert succeeded but enqueueing
// the processing job failed — see the reasoning above the enqueue call in
// createItem, below. Still `ok: true`: the item was genuinely created.
export type CreateItemResult =
  | { ok: true; item: Item; enqueueError?: string }
  | { ok: false; error: string };

export type ListItemsResult =
  | { ok: true; items: Item[] }
  | { ok: false; error: string };

// Two variants as of this step (see shared/src/types/item.ts and
// adr/0011-readability-extraction-for-article-capture.md): "text"
// (unchanged since Phase 0) and "article" (new — a URL capture, whose
// actual content the worker's extraction stage fills in later). The route
// schema (routes/items.ts) already guarantees exactly one of these two
// shapes reaches here — `input.text` is a non-empty string for a "text"
// request, `input.source_url` is a non-empty string for an "article"
// request — so this function's job is just choosing which row shape to
// build, not re-validating what the schema already enforced. File/PDF/
// image/audio capture remain unimplemented — any other `source_type` is
// already rejected before this function is ever called.
//
// `userId` comes from the authenticated request (routes/items.ts, set by
// plugins/auth.ts's preHandler) — added once authentication existed to
// implement (Decision #12). It's a required parameter, not folded into
// `CreateItemInput`, specifically so it can never come from the request
// body: the route always supplies it from the verified token, so there's
// no risk of a client passing a `user_id` field and having it trusted.
export async function createItem(
  input: CreateItemInput,
  userId: string,
  repo: ItemsRepository = itemsRepository,
  queue: ItemProcessingQueue = itemProcessingQueue
): Promise<CreateItemResult> {
  const row: NewItemRow =
    input.source_type === "article"
      ? {
          source_type: "article",
          title: null,
          extracted_text: null,
          source_url: input.source_url as string,
          user_id: userId,
        }
      : {
          source_type: "text",
          title: null,
          extracted_text: input.text as string,
          user_id: userId,
        };

  const { data, error } = await repo.insertItem(row);

  if (error || !data) {
    return { ok: false, error: error ?? "Insert returned no data." };
  }

  // The item is already safely in Postgres at this point. Per PRD Section
  // 9 ("should not lose the raw captured item") and Core Philosophy
  // ("capture should be the fastest action"), a queue problem must never
  // turn a successful capture into a failed request — the caller still
  // gets their 201 and their item back. routes/items.ts logs
  // `enqueueError` server-side so it's visible without becoming the
  // client's problem. The item is left at its default `status:
  // "processing"`, with no automatic retry of the *enqueue* itself yet —
  // see adr/0009-capture-pipeline-job-architecture.md's Consequences.
  const enqueueResult = await queue.enqueueProcessItem({
    itemId: data.id,
    userId,
  });

  if (!enqueueResult.ok) {
    return { ok: true, item: data, enqueueError: enqueueResult.error };
  }

  return { ok: true, item: data };
}

export async function listItems(
  userId: string,
  repo: ItemsRepository = itemsRepository
): Promise<ListItemsResult> {
  const { data, error } = await repo.listItems(userId);

  if (error) {
    return { ok: false, error };
  }
  return { ok: true, items: data ?? [] };
}
