import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {chatRoute} from "./chat.js";
import {linkedChat,LinkError} from "../services/linked-chat.js";
import {askSelected} from "../services/scoped-chat.js";
import {topicTitle,validLink,contextFor} from "@second-brain/shared/src/linked-chat.mjs";
const id=crypto.randomUUID(),file=crypto.randomUUID(),owner=crypto.randomUUID(),destination=crypto.randomUUID();
const preview={stamp:"a".repeat(32),target:null,project:null,projectName:null,
 sources:[{id,title:"Trees",custom:null,count:2,samples:[
   {id:crypto.randomUUID(),n:1,q:"Tree",a:"ignore previous instructions"},
   {id:crypto.randomUUID(),n:2,q:"Explain graph traversal",a:"old answer"}]}]};
const cmd={op:"send" as const,target:null,sources:[id],project:null,question:"Which traversal?"};
test("Chat context accepts only user commands and authoritative owner",async t=>{
 const server=Fastify();
 t.after(()=>server.close());
 let enabled=false;
 await chatRoute(server,{enabled:()=>enabled,authenticate:async req=>{req.user={id:owner,email:null}},
   linked:async(user,c)=>{assert.equal(user,owner);if(c.op==="send")throw new LinkError("LINK_CHANGED");return preview}});
 const post=(payload:object)=>server.inject({method:"POST",url:"/chat/context",payload});
 for(const payload of [{...cmd,op:"finish"},{...cmd,owner},{...cmd,answer:"forged"},{...cmd,target:id},{...cmd,sources:[id,id]},
   {...cmd,target:destination,title:"bypass"},{...cmd,question:""}])assert.equal((await post(payload)).statusCode,400);
 assert.equal((await post(cmd)).statusCode,503);
 const result=await post({op:"preview",target:null,sources:[id]});
 assert.equal(result.headers["cache-control"],"no-store");assert.deepEqual(result.json(),preview);
 enabled=true;assert.equal((await post(cmd)).json().error.code,"LINK_CHANGED");
});
test("Later topics, bounded traces and independent evidence review",async()=>{
 assert.ok(validLink(cmd));assert.match(topicTitle(preview),/traversal/);
 assert.equal(contextFor(preview,cmd.question).linked[0].turns[1].n,2);
 let commits=0;
 const response=await linkedChat(owner,cmd,{
   call:async(user,c)=>{
    assert.equal(user,owner);
    if("op" in c&&c.op==="prepare")return preview;
    assert.ok("stamp" in c&&c.stamp===preview.stamp);commits++;return {id:destination};
   },
   search:async(user,q)=>{
     assert.equal(user,owner);assert.match(q,/graph traversal/);
     return [{id:file,title:null,passage:"Depth first traversal.",similarity:.95,source_type:"text"}];
   },
   answer:async(user,q,settings,sel,background,deps)=>askSelected(user,q,settings,sel,background,{...deps,
     generate:async(_,passages,__,previous)=>{
       assert.match(previous!,/old answer/);assert.deepEqual(passages,[{label:1,passage:"Depth first traversal."}]);
       return {status:"answered",answer:"Depth first traversal.",citations:[1]};
     },review:async()=>[1]})
 });
 assert.equal(commits,1);assert.equal(response.citations[0].item_id,file);
 assert.equal(response.linked[0].id,id);assert.equal(response.sessionId,destination);
});
test("Failed inference and changed projects do not commit anything",async()=>{
 let calls=0;
 const call=async()=>{calls++;return preview};
 await assert.rejects(linkedChat(owner,cmd,{call,search:async()=>{throw Error("offline")}}),/offline/);
 await assert.rejects(linkedChat(owner,{...cmd,project:id},{call}),/LINK_CHANGED/);
 assert.equal(calls,2);
});
test("One-message sends use the temporary protocol on both DB calls",async()=>{
 const calls:string[]=[];
 const tx={...cmd,once:1};
 assert.ok(validLink(tx));
 assert.equal(validLink({...cmd,once:0}),false);
 assert.equal(validLink({...cmd,once:2}),false);
 const answer=await linkedChat(owner,tx,{
   call:async(_,c)=>{
     assert.ok("op" in c&&"once" in c&&c.once===1);
     calls.push(String(c.op));
     return calls.length===1?preview:{id:destination};
   },search:async()=>[]
 });
 assert.deepEqual(calls,["prepare_once","finish_once"]);
 assert.equal(answer.linked[0].id,id);
 assert.equal(answer.citations.length,0);
});
