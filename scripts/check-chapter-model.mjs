// Uses only this invented exercise. It does not connect to Supabase or read files.
import { teachChapter } from "../backend/src/services/chapter-lesson.ts";
const texts=[
  "In the practice library, a blue card marks a book due today. This helps staff find books to return before closing.",
  "For example, the atlas has a blue card, so a staff member puts it on today's return cart."
];
try {
  const lesson=await teachChapter(texts);
  const show=p=>console.log(p.point,"["+p.source+"]");
  console.log("Sample source");
  texts.forEach((text,i)=>console.log("["+(i+1)+"]",text));
  console.log("Local explanation");
  lesson.steps.forEach(show);
  console.log(lesson.question);
  show(lesson.answer);
  console.log("PASS · Qwen returned a complete lesson with in-range links. Check the meaning against the numbered passages.");
} catch {
  console.error("No valid lesson returned. Check that Ollama is running and ollama list includes qwen3:4b. Retry when idle.");
  process.exitCode=1;
}
