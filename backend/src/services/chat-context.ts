import { resolveBehaviour } from "./behaviour.js";

interface RecentTurn {
  question: string;
  result: { status: string; citations: { item_id: string }[] };
}

// Keep the first version conservative. Explicit new topics use ordinary search.
export function refersToTopic(question: string) {
  return /\b(?:it|its|them|their|that item|that note|that document)\b/i.test(question) &&
    !/^(?:is|was|would|could|can) it (?:true|possible|likely|be possible)\b/i.test(question);
}

export function followUpTopic(turns: RecentTurn[]) {
  let itemId: string | undefined;
  for (const { question, result } of turns) {
    if (result.status !== "answered" || result.citations.length !== 1) return;
    const cited = result.citations[0].item_id;
    if (!cited || (itemId && cited !== itemId)) return;
    itemId = cited;
    const resolved = resolveBehaviour(question);
    if (!resolved.ok) return;
    const message = resolved.message.trim();
    if (!refersToTopic(message)) return { question: message, itemId };
  }
}
