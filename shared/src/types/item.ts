// Matches AI_MEMORY/DATABASE_SCHEMA.md — Item entity.
// Phase 0 scope: only `status`, `source_type`, and text-only fields are populated
// by the initial POST /items. `extracted_text`, `summary`, and `tags` are filled
// in later by the processing pipeline (Phase 1) — keep them optional/nullable here.

export type SourceType = "article" | "pdf" | "video" | "audio" | "image" | "text";

export type ItemStatus = "processing" | "ready" | "failed";

export interface Item {
  id: string;
  user_id: string;
  source_type: SourceType;
  source_url: string | null;
  raw_file_ref: string | null;
  title: string | null;
  extracted_text: string | null;
  summary: string | null;
  tags: string[];
  project_id: string | null;
  created_at: string; // ISO 8601
  status: ItemStatus;
}

// Shape accepted by POST /items (Phase 0: text-only; url/file added in Phase 1).
export interface CreateItemInput {
  source_type: SourceType;
  source_url?: string;
  text?: string;
}
