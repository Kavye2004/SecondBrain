import { mentions } from "./evidence.js";
type Row = {
  id: string; user_id: string; status: string; title: string | null;
  source_type: string; extracted_text: string | null;
};

export function definitionWords(question: string) {
  const match = question.trim().match(/^(?:what\s+(?:is|are)|define|explain|describe|what\s+do\s+you\s+mean\s+by)\s+(?:(?:a|an|the)\s+)?(.+?)\s*[?.!]*$/iu);
  if (!match || match[1].length > 140) return [];
  const words = match[1].match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  if (!words.length || words.length > 10 || words.join("").length < 3 ||
      /^(?:this|that|them|its|contents|it|index)$/i.test(words[0] ?? "")) return [];
  return words;
}

async function page(owner: string, after: string | undefined) {
  const { supabase } = await import("../db/supabase.js");
  let query = supabase.from("item")
    .select("id,user_id,status,title,source_type,extracted_text")
    .eq("user_id", owner).eq("status", "ready").not("extracted_text", "is", null)
    .order("id").limit(12);
  if (after) query = query.gt("id", after);
  const { data, error } = await query.abortSignal(AbortSignal.timeout(6000));
  if (error || !data) throw Error("Saved text unavailable");
  return data as Row[];
}

// Match the whole term, including line breaks introduced by PDF extraction.
// Search locally so the question is never sent as a hosted database filter.
export async function definitionPassages(owner: string, question: string, read = page) {
  const words = definitionWords(question);
  if (!words.length) return [];
  const term = new RegExp("(?<![\\p{L}\\p{M}\\p{N}])" + words.join("[\\s\\u00ad-]+") + "(?![\\p{L}\\p{M}\\p{N}])", "giu");
  const matches: { id: string; title: string | null; source_type: string; passage: string; quote?: string }[] = [];
  let cursor: string | undefined;
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const rows = await read(owner, cursor);
    if (!rows.length) break;
    for (const row of rows) {
      if (row.user_id !== owner || row.status !== "ready" || !row.extracted_text) continue;
      const text = row.extracted_text;
      let candidate: typeof matches[number] | undefined;
      for (const hit of text.matchAll(term)) {
        const pos = hit.index!;
        const before = text.slice(Math.max(0, pos - 220), pos);
        const lead = before.split(/(?:[.!?]\s+|\n+)/).pop() ?? "";
        const start = pos - lead.length;
        const passage = text.slice(start, start + 1200).split(/\r?\n\s*\r?\n/)[0].trim();
        const tail = text.slice(pos + hit[0].length, pos + hit[0].length + 500);
        const sentence = tail.match(/^\s+(?:is|are|has|describes|refers to|represents|defines|consists of)\s+[^.!?]{12,440}[.!?](?=\s|$)/iu);
        const quote = sentence && /^\s*(?:a|an|the)?\s*$/iu.test(lead) ?
          (lead + hit[0] + sentence[0]).trim() : undefined;
        const source = { id: row.id, title: row.title, source_type: row.source_type, passage };
        if (quote && passage.includes(quote)) {
          candidate = { ...source, quote };
          break;
        }
        if (!candidate || passage.length > candidate.passage.length) candidate = source;
      }
      if (candidate) matches.push(candidate);
      if (matches.filter(m => m.quote).length >= 3) break;
    }
    const next = rows[rows.length - 1].id;
    if (next === cursor || rows.length < 12 || matches.filter(m => m.quote).length >= 3) break;
    cursor = next;
  }
  return matches.sort((a, b) => Number(!!b.quote) - Number(!!a.quote)).slice(0, 3);
}

// Only scan for missing named comparison subjects. Bound rows, elapsed time
// and returned context. No question text is sent to a database filter.
export async function comparisonPassages(owner: string, names: string[], read = page) {
  const missing = new Set(names);
  const found: { id: string; title: string | null; source_type: string; passage: string }[] = [];
  const deadline = Date.now() + 5000;
  let cursor: string | undefined;
  for (let i = 0; i < 6 && missing.size && Date.now() < deadline; i++) {
    const rows = await read(owner, cursor);
    for (const row of rows) {
      if (row.user_id !== owner || row.status !== "ready" || !row.extracted_text) continue;
      for (const name of missing) {
        const hit = mentions(row.extracted_text, name);
        if (!hit) continue;
        const start = Math.max(0, hit.index - 300);
        const passage = row.extracted_text.slice(start, start + 1200);
        found.push({ id: row.id, title: row.title, source_type: row.source_type, passage });
        for (const term of missing) if (mentions(passage, term)) missing.delete(term);
      }
    }
    if (rows.length < 12 || rows.at(-1)?.id === cursor) break;
    cursor = rows.at(-1)?.id;
  }
  return found;
}
