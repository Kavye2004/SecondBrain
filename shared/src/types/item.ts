// Matches AI_MEMORY/DATABASE_SCHEMA.md — Item entity.
// `extracted_text`, `title`, `summary`, and `tags` may all be `null`/empty
// at creation time and filled in later by the worker's processing
// pipeline (Phase 1) — for a text item, `extracted_text` is set
// immediately (the pasted text is already "extracted"); for an article
// item, it starts `null` and is filled in by the extraction stage
// (adr/0011). Keep these optional/nullable here regardless of source type.

export type SourceType = "article" | "pdf" | "video" | "audio" | "image" | "text";

export type ItemStatus = "processing" | "ready" | "failed";

export interface Item {
  id: string;
  user_id: string;
  source_type: SourceType;
  source_url: string | null;
  raw_file_ref: string | null;
  video_cues?: { start: number; end: number; text: string }[] | null;
  file_size_bytes?: number | null;
  title: string | null;
  extracted_text: string | null;
  summary: string | null;
  summary_manual?: boolean;
  tags_manual?: boolean;
  tags: string[];
  project_id: string | null;
  created_at: string; // ISO 8601
  status: ItemStatus;
}

// Shape accepted by POST /items. Two variants as of this step (August 15,
// 2026 — adr/0011-readability-extraction-for-article-capture.md):
// `{ source_type: "text", text }` (unchanged since Phase 0) and
// `{ source_type: "article", source_url }` (new). `source_url` and `text`
// are both optional here because this one type covers both variants —
// backend/src/routes/items.ts's JSON schema is what actually enforces
// "exactly one of these two shapes, not a mix." File uploads use separate endpoints; sending any other SourceType is rejected
// by that same schema.
export interface CreateItemInput {
  source_type: SourceType;
  source_url?: string;
  text?: string;
}
