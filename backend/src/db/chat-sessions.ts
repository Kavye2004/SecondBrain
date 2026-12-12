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
  async list(owner: string, offset: number) {
    const { data, error } = await (await db()).from("chat_session")
      .select("id,scope,created_at").eq("user_id", owner)
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(offset, offset + 49);
    if (error) throw error;
    return data;
  },
  async owns(owner: string, id: string) {
    const { data, error } = await (await db()).from("chat_session")
      .select("id").eq("user_id", owner).eq("id", id).maybeSingle();
    if (error) throw error;
    return data !== null;
  },
  async recent(owner: string, id: string) {
    const { data, error } = await (await db()).from("chat_turn")
      .select("question,result").eq("user_id", owner).eq("session_id", id)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(4);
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
