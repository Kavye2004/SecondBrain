import { itemsRepository, type ItemsRepository } from "../db/items.js";
import type { CreateItemInput, Item } from "@second-brain/shared";

export type CreateItemResult =
  | { ok: true; item: Item }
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
  repo: ItemsRepository = itemsRepository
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
