import type { Item } from "@second-brain/shared";

// Row shape the JSON capture route is allowed to insert. Two variants as of this step
// (adr/0011-readability-extraction-for-article-capture.md): a text
// capture, with its content already in `extracted_text`; and an article
// (URL) capture, with `source_url` set and `extracted_text`/`title` left
// `null` for the worker's extraction stage to fill in later. PDF upload
// has its own reservation and confirmation operations.
//
// user_id is required here (it wasn't before authentication existed —
// see AI_MEMORY/DECISIONS.md Decision #12). The value comes from the
// verified auth token in routes/items.ts via services/items.ts, never from
// the request body — a client cannot set another user's id by sending one.
export type NewItemRow =
  | {
      source_type: "text";
      title: string | null;
      extracted_text: string;
      source_url?: null;
      user_id: string;
    }
  | {
      source_type: "article";
      title: string | null;
      extracted_text: string | null;
      source_url: string;
      user_id: string;
    };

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
  // Scoped to a single user's items (DATABASE_SCHEMA.md's stated indexing
  // rationale: "every query is scoped to a user" — item_user_id_idx exists
  // in the migration for exactly this query). Single-user MVP means this
  // filter is currently redundant with "every row in the table," but it's
  // the correct, forward-compatible query regardless, and it means an
  // item.user_id that's somehow wrong (a bug, a manually-inserted row)
  // fails safe by being excluded rather than leaking into a response.
  listItems(userId: string): Promise<DbResult<Item[]>>;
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
    // `row as any`: same "no generated Database types wired in" gap the
    // read-side cast below already documents (Decision #9 — no ORM), but
    // hitting it from the other direction. supabase-js's own `.insert()`
    // typing can't cleanly resolve a *union* argument type (NewItemRow's
    // two variants) without a generated `Database` schema to check it
    // against — this is a TypeScript/supabase-js inference limitation,
    // not a runtime concern; `NewItemRow`'s own definition above is what
    // actually keeps this call honest, checked at every call site in
    // services/items.ts that builds a row to pass in here.
    const { data, error } = await supabase
      .from("item")
      .insert(row as any)
      .select()
      .single();

    // No generated Database types are wired into the Supabase client yet
    // (Decision #9 — no ORM, no auto-generated types). This cast is the
    // manual bridge for that gap; the row shape is guaranteed by the
    // migration (database/migrations/0001_create_item_table.sql).
    return { data: (data as Item) ?? null, error: error?.message ?? null };
  },

  async listItems(userId) {
    const { supabase } = await import("./supabase.js");
    const { data, error } = await supabase
      .from("item")
      .select("*")
      .eq("user_id", userId)
      // A reserved file is visible only after the upload is confirmed or fails.
      .or("source_type.not.in.(pdf,image,audio,video),and(source_type.eq.audio,file_size_bytes.is.null),raw_file_ref.not.is.null,status.neq.processing")
      .order("created_at", { ascending: false });

    return { data: (data as Item[]) ?? null, error: error?.message ?? null };
  },
};
