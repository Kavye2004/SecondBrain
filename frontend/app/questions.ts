import type { ChatRequest, ChatResponse, Turn } from "./chat-api";

// Preserve a single question, URLs, decimal numbers and wrapped sentences.
// Split explicit question boundaries and numbered lines, never arbitrary "and".
const commandPrefix = /^(?:\/(?:auto|direct|teach|brief|short|deep|detailed|(?:format|fmt) +(?:bullets|paragraphs))\s+)+/i;

export function questions(input: string) {
  const text = input.trim();
  const commands = text.match(commandPrefix)?.[0] ?? "";
  const body = text.slice(commands.length);
  const parts = body.split(/(?<=[?？])\s+(?=(?:\d+[.)]\s+|[^?？\n]*[?？]))|\n\s*(?=\d+[.)]\s+)/u)
    .map(part => part.trim().replace(/^\d+[.)]\s+/, "")).filter(Boolean);
  return parts.length > 1 ? parts.map(part => commands + part) : [text];
}

export async function askSequence(
  input: Extract<ChatRequest, { kind: "ask" }>,
  send: (input: ChatRequest) => Promise<ChatResponse>,
  progress: (message: string) => void,
  saved: (id: string, turn: Turn, remaining: string) => void,
) {
  // A pasted title can itself contain question marks or numbered text.
  const parts = input.once ? [input.question.trim()] : questions(input.question);
  if (parts.length > 5) return { error: "Send up to five questions at once." };
  let id = input.id;
  for (const [i, question] of parts.entries()) {
    if (parts.length > 1) progress(`Question ${i + 1} of ${parts.length}…`);
    const data = await send({ ...input, id, question });
    if ("error" in data) return data;
    if (!("turn" in data)) return { error: "Check saved chats before retrying." };
    id = data.id;
    // Retain numbered boundaries on retry even for questions without punctuation.
    const rest = parts.slice(i + 1);
    const prefix = input.question.trim().match(commandPrefix)?.[0] ?? "";
    const remaining = rest.length > 1 && rest.some(part => !/[?？]$/.test(part)) ? prefix + rest.map((part, index) =>
      (index + 1) + ". " + part.slice(prefix.length)).join("\n") : rest.join("\n");
    saved(id, data.turn, remaining);
  }
  return null;
}
