// Matches AI_MEMORY/DATABASE_SCHEMA.md — Project entity.
// Not created until Phase 2 (PRD Section 7.2) — defined here now since the
// shape is already fully specified, so frontend/backend can reference it
// without redefining it later.

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  created_at: string; // ISO 8601
}
