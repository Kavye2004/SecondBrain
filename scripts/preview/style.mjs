// Sample workspace only. Preferences are reset on page reload.
import {answerPlan,resolveBehaviour,presentAnswer} from "../../shared/src/reply-style.mjs";
export function demoPreference(){
 let state={revision:0,style:{}};
 return cmd=>{
   if(cmd.op==="get")return state;
   if(cmd.revision!==state.revision)return {error:"STALE"};
   state={revision:state.revision+1,style:cmd.style};
   return state;
 };
}
export function demoAnswer(question,style,text){
 const parsed=resolveBehaviour(question,style);
 if(!parsed.ok)return parsed.error.message;
 const settings=parsed.settings;
 const lines=text.trim().split(/(?<=[.?!])\s+|\n+/).filter(Boolean);
 const plan=answerPlan(parsed.message,settings.mode);
 const n=settings.detail==="deep"?5:settings.detail==="brief"?1:plan.kind==="direct"?1:plan.kind==="teach"?5:2;
 return presentAnswer(lines.slice(0,n).join(settings.format==="bullets"?"\n":" "),settings);
}
