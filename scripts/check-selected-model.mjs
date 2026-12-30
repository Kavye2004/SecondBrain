// Explicit local smoke test with two invented passages. Never connects to a user's database.
import {askSelected} from "../backend/src/services/scoped-chat.ts";

const ids=["12345678-1234-4234-8234-123456789011","12345678-1234-4234-8234-123456789012"];
const passages=["The oak trail is 3 km long.","The river trail is 7 km long."];
let reason="";
try{
  const answer=await askSelected("sample","Compare the lengths of the oak trail and the river trail in kilometres. State only the two trail names with their distances in km.",
    {},{ids,mode:"compare"},undefined,{
      trace:code=>{reason ||= code},
      ready:async()=>ids,
      ranked:async(_owner,vector,_limit,selected)=>{
        if(vector?.length!==768||selected?.join()!==ids.join())throw Error("Unexpected retrieval arguments.");
        return ids.map((id,index)=>({id,source_type:"text",title:null,passage:passages[index],similarity:1}));
      },
    });
  if(answer.status!=="answered"||answer.citations.length!==2){
    console.error("Comparison declined ("+(reason||"incomplete-coverage")+"). No unsupported comparison was accepted.");
    console.error(reason.startsWith("draft")?"The draft did not support both trails.":"The independent check could not verify the comparison. Keep verification enabled.");
    process.exitCode=1;
  }else if(!/oak(?: trail)?[^0-9]{0,48}\b3(?:\.0+)?\s*km\b/i.test(answer.answer)||
    !/river(?: trail)?[^0-9]{0,48}\b7(?:\.0+)?\s*km\b/i.test(answer.answer)){
    console.error("Both citations passed, but check the sample distances manually.",answer.answer);
    process.exitCode=1;
  }else{
    console.log("PASS · Local embedding, generation and evidence review accepted two citations.");
    console.log(answer.answer);
    console.log("Check the sample against these facts. The oak trail is 3 km and the river trail is 7 km.");
  }
}catch{
  console.error("Local check unavailable. Confirm Ollama is running and ollama list shows embeddinggemma:300m and qwen3:4b. Retry when idle.");
  process.exitCode=1;
}
