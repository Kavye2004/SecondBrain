// Local owner diagnostic. Re-run only deterministic lookup, never print private text or IDs.
import {loadRootEnv} from "./config/load-env.js";
import {sessions} from "./db/chat-sessions.js";
import {resolveBehaviour} from "./services/behaviour.js";
import {followUpTopic,refersToTopic} from "./services/chat-context.js";
import {lookupNote} from "./services/note-lookup.js";

async function main() {
  loadRootEnv();
  const owner=process.env.SB_DIAG_OWNER?.trim();
  const chat=process.env.SB_DIAG_CHAT?.trim().replace(/\/$/,"").split("/").at(-1);
  const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
  if(!owner || !chat || !uuid.test(owner) || !uuid.test(chat)) {
    console.error("Enter the Auth user UUID and the saved chat URL ending in its UUID.");
    process.exitCode=1;
    return;
  }
  const turns=await sessions.recent(owner.toLowerCase(),chat.toLowerCase());
  if(!turns.length) console.info("No saved turns found for this owner and chat.");
  for(let i=turns.length-1;i>=0;i--){
    const parsed=resolveBehaviour(turns[i].question);
    if(!parsed.ok) continue;
    const q=parsed.message.trim();
    const reference=refersToTopic(q);
    const topic=reference ? followUpTopic(turns.slice(i+1)) : undefined;
    const result=reference && !topic ? undefined : await lookupNote(owner.toLowerCase(),q,topic);
    const stored=turns[i].result;
    console.log("Turn",turns.length-i,{
      saved:stored.status==="answered"?"answered":"unanswered",
      scope:reference?(topic?"anchored":"unresolved"):"new",
      lookup:result?.kind??"no direct answer",
      sameSource:result?.kind==="fact" && stored.status==="answered"
        ? stored.citations.some((c:{item_id:string})=>c.item_id===result.citation.item_id) : null
    });
  }
}
main().catch(()=>{console.error("Read failed. Check the backend environment and database connection.");process.exitCode=1;});
