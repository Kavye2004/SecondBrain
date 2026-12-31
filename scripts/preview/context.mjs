// In-memory UI fixture only. The server owns all production validation.
import {topicTitle,contextFor} from "../../shared/src/linked-chat.mjs";
export function numbered(s,rows){
 return rows.map((t,i)=>({...t,id:t.id??s.id.slice(0,-12)+String(i+1).padStart(12,"0")}));
}
export function mockLinks(sessions,cmd,turns){
 const find=id=>sessions.find(s=>s.id===id);
 const target=find(cmd.target);
 const ids=[...(cmd.sources??target?.contextIds??[]),...(cmd.add?[cmd.add]:[])];
 const cycle=(id,seen=new Set())=>{
   if(seen.has(id))return true;
   return find(id)?.contextIds?.some(i=>cycle(i,new Set([...seen,id])));
 };
 if(ids.length>3||new Set(ids).size!==ids.length||ids.some(id=>!find(id)||cycle(id,new Set([cmd.target]))))
   return {error:"Choose up to three different chats without linking back to the destination."};
 function thread(s){
   const data=turns(s);
   return {id:s.id,title:s.custom_title||s.title,custom:s.custom_title||s.title,count:data.length,
     samples:data.map((t,i)=>({id:t.id,n:i+1,q:t.question,a:t.result.answer})).slice(-36)};
 }
 const context={target:target?thread(target):null,sources:ids.map(id=>thread(find(id))),stamp:"a".repeat(32),project:null,projectName:null};
 if(cmd.op==="apply"){
   target.contextIds=ids;
   if(cmd.title){target.title=cmd.title;target.custom_title=cmd.title}
   return {applied:target.id};
 }
 if(cmd.op==="suggest")return {suggestion:topicTitle(context),model:false};
 if(cmd.op==="send")return contextFor(context,cmd.question);
 return {context};
}
