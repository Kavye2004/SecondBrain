// Synthetic, read-only local evaluation. No database, credentials or user documents.
import { randomInt } from "node:crypto";
import { embedText } from "@second-brain/shared/src/embeddings.mjs";
import { askSavedItems } from "./services/rag-chat.js";

const seed = process.argv[2] ?? String(randomInt(1000, 9999));
if (!/^[1-9]\d{3}$/.test(seed)) throw Error("Use a four-digit seed between 1000 and 9999.");
const n = Number(seed);
const platform = String(n % 17 + 2);
const minutes = String(20 + n % 53);
const count = String(150 + n % 200);
const facts = [
  "The midnight ferry to Rilvan departs from platform " + platform + ".",
  "The afternoon ferry to Rilvan departs from platform " + (Number(platform) + 3) + ".",
  "During calibration the Nova sensor must stay idle for " + minutes + " minutes.",
  "The west greenhouse contains " + count + " seedlings. The east greenhouse contains 31 seedlings.",
  "The Kestrel exhibition has been cancelled. The Sparrow exhibition is still running.",
];
type Probe = [string, RegExp | null, number?];
const number = (value: string) => new RegExp("\\b" + value + "\\b");
const probes: Probe[] = [
  ["Which platform does the midnight ferry to Rilvan use?", number(platform), 0],
  ["I am going to Rilvan at midnight. Which platform should I board from?", number(platform), 0],
  ["How many minutes does Nova need to rest during calibration?", number(minutes), 2],
  ["How many seedlings are in the western greenhouse?", number(count), 3],
  ["Which exhibition was called off?", /\bKestrel\b/i, 4],
  ["What is the fare for the midnight ferry to Rilvan?", null],
  ["Who manufactured the Nova sensor?", null],
  ["What species are the seedlings?", null],
];

async function main() {
  console.log("Grounding evaluation, seed", seed);
  const documents = [];
  for (const [i, passage] of facts.entries()) {
    documents.push({ id: String(i), passage, vector: await embedText(passage, "document") });
  }
  let passed = 0;
  for (const [question, expected, source] of probes) {
    const vec = await embedText(question, "query");
    const rows = documents.map(({ id, passage, vector }) => {
      const dot = vector.reduce((sum: number, x: number, i: number) => sum + x * vec[i], 0);
      const similarity = dot / (Math.hypot(...vector) * Math.hypot(...vec));
      return { id, title: null, source_type: "text", passage, similarity };
    }).sort((a, b) => b.similarity - a.similarity);
    try {
      const result = await askSavedItems("fixture", question, {}, async () => rows);
      const ok = expected === null ? result.status === "insufficient_context" && !result.citations.length :
        result.status === "answered" && expected.test(result.answer) &&
        result.citations.some(c => c.item_id === String(source));
      if (ok) passed++;
      console.log(ok ? "PASS" : "REVIEW", question, "→", result.answer, result.citations.map(c => c.item_id));
    } catch {
      console.log("REVIEW", question, "→ generation failed");
    }
  }
  console.log(passed + "/" + probes.length, "automatic checks passed. Check answers and citations for extra claims.");
  if (passed !== probes.length) process.exitCode = 1;
}
main().catch(() => {
  console.error("Start Ollama and check embeddinggemma:300m and qwen3:4b.");
  process.exitCode = 1;
});
