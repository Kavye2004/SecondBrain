// Optional local Qwen check. Fixed passages replace retrieval. No database or saved content.
import {askSelected} from "../backend/src/services/scoped-chat.ts";
const id="11111111-1111-4111-8111-111111111111";
const passage="The Hill Library opens at 9 am. The librarian opens the reading room first so students can study before class.";
const selection={mode:"ask",ids:[id]};
const deps={
 ready:async()=>[id],embed:async()=>[],
 ranked:async()=>[{id,title:"Sample timetable",source_type:"text",passage,similarity:1}]
};
try{
 for(const [mode,question,expected] of [
   ["direct","What time does the Hill Library open?",/\b(?:0?9(?::00)?\s*a\.?m|nine\b)/i],
   ["teach","Explain why the reading room opens first.",/before (?:their )?(?:morning )?class/i],
   ["auto","When does the Hill Library close?",null]
 ]){
  const stages=[];
  const result=await askSelected("fixture",question,{mode},selection,undefined,{...deps,trace:stage=>stages.push(stage)});
  if(stages.length)console.log(mode,"checks",stages.join(" → "));
  console.log(mode,question,"\n",result.answer);
  const ok=expected?result.status==="answered"&&expected.test(result.answer)&&
   result.citations.length===1&&result.citations[0].item_id===id:
   result.status==="insufficient_context"&&!result.citations.length;
  if(!ok){
    console.error("Review the sample response, citations or abstention for",mode);
    process.exitCode=1;
  }
 }
 if(!process.exitCode)console.log("PASS · Local Qwen sample, citations and unsupported question. No database access.");
}catch{
 console.error("Local generation or review did not finish. Check Ollama, qwen3:4b and available memory. Retry when idle.");
 process.exitCode=1;
}
