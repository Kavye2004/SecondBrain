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
export interface ItemsRepository {
  updateItemStatus(itemId: string, status: ItemStatus): Promise<DbResult<Item>>;
}

// `./supabase.js` is imported dynamically inside the method, not statically
// at the top of this file, for the same reason backend/src/db/items.ts
// documents: merely importing this module (which happens every time
// jobs/process-item.ts loads, including in the test suite) must never
// trigger supabase.ts's import-time env-var check.
export const itemsRepository: ItemsRepository = {
  async updateItemStatus(itemId, status) {
    const { supabase } = await import("./supabase.js");
    const { data, error } = await supabase
      .from("item")
      .update({ status })
      .eq("id", itemId)
      .select()
      .single();

    return { data: (data as Item) ?? null, error: error?.message ?? null };
  },
};
