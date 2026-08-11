import { itemsRepository, type ItemsRepository } from "../db/items.js";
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

// Phase 0 scope (see shared/src/types/item.ts and PRD Section 16): only
// text captures are accepted here. The route schema already rejects any
// `source_type` other than "text" before this runs, and requires `text` to
// be a non-empty string — so `input.text` is guaranteed present by the time
// this is called. url/file capture + the extraction pipeline are Phase 1.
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
  const { data, error } = await repo.insertItem({
    source_type: "text",
    title: null,
    extracted_text: input.text as string,
    user_id: userId,
  });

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
