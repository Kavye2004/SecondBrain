// A separate, read-only check with supplied evidence. Isolate answer support
// from database recall and from the original embedding-based seed suite.
import { askSavedItems } from "./services/rag-chat.js";

const cases: [string, string[], RegExp | null, number[]][] = [
  ["When was the violin insured?", ["The violin is stored in a cedar case."], null, []],
  ["When was the violin insured?", ["The violin was insured on 8 April 2024."], /8 April 2024/i, [0]],
  ["Who manufactured the recorder?", ["The recorder was repaired by Lyra Audio."], null, []],
  ["Who manufactured the recorder?", ["Orchid Works manufactured the recorder. Lyra Audio serviced it."], /Orchid Works/i, [0]],
  ["What material is the arch made of?", ["The arch has a height of nine metres."], null, []],
  ["What material is the arch made of?", ["The arch is carved from limestone."], /limestone/i, [0]],
  ["Which opened earlier, Linden or Pavo?", ["Pavo opened in 1972.", "Linden opened in 1998."], /Pavo/i, [0, 1]],
  ["Which opened earlier, Linden or Pavo?", ["Linden opened in 1998.", "Pavo opened in 2014."], /Linden/i, [0, 1]],
  ["Which opened earlier, Linden or Pavo?", ["Pavo opened in 1972.", "Linden has a glass roof."], null, []],
  ["How many strings are there altogether?", ["The first instrument has four strings and the second has six."], /\b(10|ten)\b/i, [0]],
];
let passed = 0;
for (const [question, texts, expected, ids] of cases) {
  const rows = texts.map((passage, i) => ({ passage, id: String(i), title: null, source_type: "text", similarity: 1 }));
  try {
    const result = await askSavedItems("offline", question, {}, async () => rows);
    const labels = new Set(result.citations.map(c => c.item_id));
    const ok = expected ? result.status === "answered" && expected.test(result.answer) &&
      labels.size === ids.length && ids.every(i => labels.has(String(i))) :
      result.status === "insufficient_context" && !labels.size;
    if (ok) passed++;
    console.log(ok ? "CHECK" : "REVIEW", question, texts, result.answer, [...labels]);
  } catch {
    console.log("REVIEW", question, "Local generation or verification unavailable.");
  }
}
console.log(passed + "/" + cases.length + " preliminary checks. Review winners, qualifiers and citations manually.");
if (passed !== cases.length) process.exitCode = 1;
