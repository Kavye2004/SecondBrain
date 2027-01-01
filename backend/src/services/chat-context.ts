import { resolveBehaviour } from "./behaviour.js";

type Citation = { item_id: string; excerpt?: string; source_type?: string };
interface RecentTurn {
  question: string;
  result: { status: string; answer?: string; citations: Citation[] };
}
export type Topic = { question: string; itemId: string; recentQuestion?: string; alternatives?: string[] };

export function refersToTopic(question: string) {
  const text = question.trim();
  // Explicit transitions take priority over pronouns in the new question.
  if (/^(?:new topic|different topic|switch topics?|change (?:the )?topic|moving on|naya topic|ab baat karte hain|नया विषय|अब बात करते हैं)(?:[\s,:.!?।–—-]|$)/iu.test(text)) return false;
  if (/(?:^|\s)(?:iska|iski|iske|ise|isko|uska|uski|uske|usko|inhe|इसे|इसका|इसकी|इसके|इसको|उसका|उसकी|उसके|उसको)(?=[\s,.!?।]|$)/iu.test(text)) return true;
  return /^(?:(?:please\s+)?(?:tell|show|list|give|explain|describe)(?: me)?\s+)?(?:the\s+)?(?:contents|table of contents|index)(?: please)?[.!?]*$/i.test(text) ||
    (/\b(?:it|its|them|their|they|she|he|his|her|that item|that note|that document|this pdf|that pdf)\b/i.test(text) &&
    !/^(?:is|was|would|could|can) it (?:true|possible|likely|be possible)\b/i.test(text));
}

// Accept overlapping text notes only when they share a substantive opening fact.
// Never collapse different places, negations, documents or unsupported citation IDs.
export function sameOpening(notes: Citation[]) {
  const facts = notes.map(note => {
    if (note.source_type !== "text" || typeof note.excerpt !== "string") return "";
    return note.excerpt.trim().split(/[.!?](?:\s|$)|\n/)[0].toLowerCase()
      .replace(/\s+/g, " ").replace(/\binside the\b/g, "in the").trim();
  });
  return !!facts.length && facts[0].length >= 24 && facts.every(fact => fact === facts[0]);
}

export function followUpTopic(turns: RecentTurn[]): Topic | undefined {
  let recentQuestion: string | undefined;
  let candidates: string[] | undefined;
  for (const { question, result } of turns) {
    const resolved = resolveBehaviour(question);
    if (!resolved.ok) return;
    const message = resolved.message.trim();
    // Allow a retry after a failed reference, never cross an explicit topic change.
    if (result.status === "insufficient_context" && refersToTopic(message) && !candidates &&
        (result.answer === "Which saved item do you mean?" ||
         (result.answer === "I couldn’t find enough information in your saved items to answer that." &&
          !/\b(?:instead|another|other|different|new topic)\b/i.test(message) &&
          !/\b[A-Z][A-Za-z0-9]{2,}\b/.test(message.replace(/^\S+\s*/, ""))) || /\b(contents|index)\b/i.test(message))) continue;
    const cited = result.citations;
    if (result.status !== "answered" || !cited.length || cited.some(c => !c.item_id)) return;
    if (cited.length > 1 && !sameOpening(cited)) return;
    const ids = cited.map(c => c.item_id);
    candidates = candidates ? candidates.filter(id => ids.includes(id)) : ids;
    if (!candidates.length) return;
    if (refersToTopic(message)) recentQuestion ??= message;
    else {
      const [itemId, ...alternatives] = candidates;
      return { question: message, itemId, ...(recentQuestion ? { recentQuestion } : {}), ...(alternatives.length ? { alternatives } : {}) };
    }
  }
}
