// Matches AI_MEMORY/DATABASE_SCHEMA.md — Embedding entity.
// Created by the processing pipeline (Phase 1), not Phase 0.

export interface Embedding {
  id: string;
  item_id: string; // FK -> Item, ON DELETE CASCADE
  vector: number[];
  chunk_index: number;
  chunk_text: string;
}
