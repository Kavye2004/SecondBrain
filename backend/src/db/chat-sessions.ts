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
    const { data, error } = await (await db()).rpc("search_chat_sessions_v2", {
      p_owner: owner, p_offset: offset, p_query: query,
    });
    if (error) throw error;
    return data as { id: string; created_at: string; scope: string; custom_title?: string | null;
      first_question?: string | null; pinned?: boolean; last_activity?: string }[];
  },
  async remove(owner: string, id: string) {
    const { data, error } = await (await db()).from("chat_session").delete()
      .eq("user_id", owner).eq("id", id).select("id").maybeSingle();
    if (error) throw error;
    return data !== null;
  },
  async pin(owner: string, id: string, pinned: boolean) {
    const { data, error } = await (await db()).from("chat_session").update({ pinned })
      .eq("user_id", owner).eq("id", id).select("id").maybeSingle();
    if (error) throw error;
    return data !== null;
  },
  async rename(owner: string, id: string, title: string | null) {
    const { data, error } = await (await db()).from("chat_session")
      .update({ custom_title: title }).eq("user_id", owner).eq("id", id).select("id").maybeSingle();
    if (error) throw error;
    return data !== null;
  },
  async lookup(owner: string, id: string) {
    const read=async(fields:string)=>(await db()).from("chat_session")
      .select(fields).eq("user_id", owner).eq("id", id).maybeSingle();
    const row=await read("custom_title,pinned,context_ids,project_id");
    const {data,error}=row.error?.code==="42703"?await read("custom_title,pinned"):row;
    if (error) throw error;
    return data as { custom_title: string | null; pinned?: boolean; context_ids?:string[];project_id?:string|null } | null;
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
