import type { askSavedItems } from "../services/rag-chat.js";

async function db() {
  return (await import("./supabase.js")).supabase;
}

export const sessions = {
  async create(owner: string) {
    const { data, error } = await (await db()).from("chat_session")
      .insert({ user_id: owner }).select("id,scope,created_at").single();
    if (error) throw error;
    return data;
  },
  async list(owner: string, offset: number, query = "") {
    const { data, error } = await (await db()).rpc("search_chat_sessions", {
      p_owner: owner, p_offset: offset, p_query: query,
    });
    if (error) throw error;
    return data as { id: string; created_at: string; scope: string; custom_title?: string | null;
      first_question?: string | null; last_activity?: string }[];
  },
  async rename(owner: string, id: string, title: string | null) {
    const { data, error } = await (await db()).from("chat_session")
      .update({ custom_title: title }).eq("user_id", owner).eq("id", id).select("id").maybeSingle();
    if (error) throw error;
    return data !== null;
  },
  async lookup(owner: string, id: string) {
    const { data, error } = await (await db()).from("chat_session")
      .select("custom_title").eq("user_id", owner).eq("id", id).maybeSingle();
    if (error) throw error;
    return data as { custom_title: string | null } | null;
  },
  async recent(owner: string, id: string) {
    const { data, error } = await (await db()).from("chat_turn")
      .select("question,result").eq("user_id", owner).eq("session_id", id)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(10);
    if (error) throw error;
    return data;
  },
  async history(owner: string, id: string, offset: number) {
    const { data, error } = await (await db()).from("chat_turn")
      .select("id,question,result,created_at").eq("user_id", owner).eq("session_id", id)
      .order("created_at").order("id").range(offset, offset + 49);
    if (error) throw error;
    return data;
  },
  async save(owner: string, id: string, question: string, result: Awaited<ReturnType<typeof askSavedItems>>) {
    const { error } = await (await db()).from("chat_turn")
      .insert({ user_id: owner, session_id: id, question, result });
    if (error) throw error;
  },
};
