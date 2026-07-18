// Matches AI_MEMORY/DATABASE_SCHEMA.md — ChatSession / ChatMessage entities.
// Built in Phase 1 (RAG chat), not Phase 0.

export type ChatScope = "all" | "tag" | "project" | "item_ids";

export interface ChatSession {
  id: string;
  user_id: string;
  scope: ChatScope;
  created_at: string; // ISO 8601
}

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  session_id: string; // FK -> ChatSession
  role: ChatRole;
  content: string;
  cited_item_ids: string[];
  created_at: string; // ISO 8601
}
