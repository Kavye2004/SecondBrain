import type { Item } from "@second-brain/shared";

// Row shape this phase is allowed to insert. Phase 0 scope (see
// shared/src/types/item.ts): source_type is always "text" — url/file
// capture lands in Phase 1 alongside the extraction pipeline.
export interface NewItemRow {
  source_type: "text";
  title: string | null;
  extracted_text: string;
}

export interface DbResult<T> {
  data: T | null;
  error: string | null;
}

// Narrow interface covering exactly the two operations items routes need.
// Kept narrow (not `SupabaseClient` directly) so `services/items.ts` can be
// unit-tested with a plain fake object instead of a live database —
// CODING_STANDARDS.md requires a happy-path + failure-path test per
// endpoint, and CLAUDE_WORKFLOW.md Section 10 requires the automated suite
// not depend on live infrastructure. This is the repository pattern
// ARCHITECTURE.md Section 10 flagged as "record patterns as they're
// introduced" — this is its first real use.
export interface ItemsRepository {
  insertItem(row: NewItemRow): Promise<DbResult<Item>>;
  listItems(): Promise<DbResult<Item[]>>;
}

// The real, Supabase-backed implementation. `./supabase.js` is imported
// dynamically inside each method (not statically at the top of this file)
// so that merely importing `items.ts` — which happens every time the
// server or test suite loads `routes/items.ts` — never triggers
// `supabase.ts`'s import-time env-var check. That check only needs to
// pass when a real DB call is about to happen. Same rationale already
// documented in `verify-connection.ts` for the same underlying reason.
export const itemsRepository: ItemsRepository = {
  async insertItem(row) {
    const { supabase } = await import("./supabase.js");
    const { data, error } = await supabase
      .from("item")
      .insert(row)
      .select()
      .single();

    // No generated Database types are wired into the Supabase client yet
    // (Decision #9 — no ORM, no auto-generated types). This cast is the
    // manual bridge for that gap; the row shape is guaranteed by the
    // migration (database/migrations/0001_create_item_table.sql).
    return { data: (data as Item) ?? null, error: error?.message ?? null };
  },

  async listItems() {
    const { supabase } = await import("./supabase.js");
    const { data, error } = await supabase
      .from("item")
      .select("*")
      .order("created_at", { ascending: false });

    return { data: (data as Item[]) ?? null, error: error?.message ?? null };
  },
};
