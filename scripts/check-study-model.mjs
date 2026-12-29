// Explicit, synthetic, and independent of the database and environment file.
import {explainPassage} from "../backend/src/services/study.ts";

try {
  const lesson=await explainPassage("Evaporation is the change from liquid water into water vapor. Heat speeds up evaporation.");
  console.log("PASS · Local qwen3:4b returned a complete lesson with a matching quote.");
  console.log("Check this sample explanation for accuracy:",lesson.explanation);
  console.log("Evidence:",lesson.quote);
} catch {
  console.error("No verified explanation. Check that Ollama is running and qwen3:4b is available with ollama list. Retry when idle. The source guide still works.");
  process.exitCode=1;
}
