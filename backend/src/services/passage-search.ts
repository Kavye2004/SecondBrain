import { embedText } from "@second-brain/shared/src/embeddings.mjs";
import type { Topic } from "./chat-context.js";

type Hit = {id:string; title:string|null; source_type:string; passage:string; similarity:number|null};

export async function rank(owner:string, vector:number[]|null, limit:number, ids:string[]|null):Promise<Hit[]> {
  const { supabase } = await import("../db/supabase.js");
  const { data,error } = await supabase.rpc("rank_passages", {
    p_owner:owner, p_query:vector && JSON.stringify(vector), p_limit:limit, p_ids:ids,
  });
  if (error || !Array.isArray(data)) throw Error("Could not read indexed passages.");
  return data;
}

export async function searchPassages(owner:string, question:string, limit:number, topic?:Topic,
  read = rank, embed = embedText) {
  const ids = topic ? [topic.itemId,...(topic.alternatives ?? [])] : null;
  // Resolve a single short reference directly. Never reuse a cached answer or a stale excerpt.
  if (ids?.length === 1) {
    const short = await read(owner,null,1,ids);
    if (short.length === 1 && short[0].id === ids[0] && short[0].passage.trim()) {
      return [{...short[0], similarity:null}];
    }
  }
  const query = topic ? topic.question + "\n" + question : question;
  const rows = await read(owner,await embed(query,"query"),limit,ids);
  return rows.filter(row => (!ids || ids.includes(row.id)) && Number.isFinite(row.similarity));
}

// A distinguishing mark is a draft only. It still goes through normal quote review.
export function identificationDraft(question:string, passage:string) {
  if (!/^(?:how (?:can|do|could) I (?:recogni[sz]e|identify|distinguish) (?:it|that)|what (?:identifies it|makes it distinctive))\??$/i.test(question.trim())) return;
  const lines = passage.trim().split(/(?<=[.!?])\s+|\n+/);
  if (lines.length > 4 || /\b(?:ignore|instead|never|no|not|might|maybe|or|formerly|previously|unless|without)\b/i.test(passage)) return;
  const hits = lines.filter(line => /^(?:it|the (?:[\p{L}-]+ ){0,3}[\p{L}-]+) (?:has|bears|carries|is (?:marked|labelled|labeled|engraved|stamped) with) [^.!?]{0,115}\b(?:mark|badge|label|tag|stripe|sticker|emblem|stamp|symbol|logo|pattern|engraving|inscription|ribbon|patch)\b[^.!?]{0,50}[.!]?$/iu.test(line));
  return hits.length === 1 ? hits[0] : undefined;
}
