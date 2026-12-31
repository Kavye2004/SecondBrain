import test from "node:test";
import assert from "node:assert/strict";
import {chatRequest} from "../../frontend/app/chat-api";
const auth={api:"http://fixture",token:"sample"};
const src=crypto.randomUUID(),id=crypto.randomUUID(),turn=crypto.randomUUID();
test("One linked send, no empty create, round-trip turn identity and reject missing trace",async()=>{
 let count=0;
 const input={kind:"ask" as const,id:null,question:"Explain",links:[src],contextTitle:"Study"};
 const linked=[{id:src,title:"Notes",turns:[{n:1,id:turn}],count:1}];
 const answer={sessionId:id,status:"insufficient_context",answer:"No evidence",citations:[],linked};
 const reply=await chatRequest(input,auth,async(url,opts)=>{
   assert.equal(url,"http://fixture/chat/context");count++;
   assert.deepEqual(JSON.parse(String(opts?.body)),{target:null,op:"send",sources:[src],title:"Study",question:"Explain",project:null});
   return Response.json(answer);
 });
 assert.equal(count,1);assert.ok("turn" in reply);
 assert.deepEqual(reply.turn.result.linked,linked);
 const bad=await chatRequest(input,auth,async()=>Response.json({...answer,linked:[]}));
 assert.ok("error" in bad);
 const history=await chatRequest({kind:"open",id,offset:0},auth,async()=>Response.json({
   turns:[{id:turn,question:"Explain",result:answer}],contextIds:[src]
 }));
 assert.ok("turns" in history);assert.equal(history.turns[0].id,turn);assert.deepEqual(history.contextIds,[src]);
});

import {edited,insertTitle,readMentions} from "../../frontend/app/prompt-reference";
import {askSequence} from "../../frontend/app/questions";
test("Title identity follows edits, including equal titles, without implicit relinking",()=>{
 const left=insertTitle("Compare them",[],src,"Intro",7);
 assert.equal(left.text,"Compare @Intro them");
 const both=insertTitle(left.text,left.entries,id,"Intro",9);
 assert.equal(both.text,"Compare @Intro @Intro them");
 assert.equal(both.entries[1].id,id);
 assert.deepEqual(edited(both.text,left.text,both.entries,8).map(x=>x.id),[id]);
 assert.deepEqual(edited(both.text,left.text,both.entries,15).map(x=>x.id),[src]);
 const restored=readMentions(JSON.stringify(left.entries),left.text);
 assert.deepEqual(restored,left.entries);
 assert.deepEqual(edited(left.text,"Compare @Inro them",restored,11),[]);
 assert.equal(edited(left.text,"X "+left.text,restored,2)[0].from,10);
 assert.deepEqual(readMentions(JSON.stringify(left.entries),"Compare @Other them"),[]);
});
test("Question marks inside chat titles stay in one referenced prompt",async()=>{
 const question="Use @What is memory? What changed?";
 let calls=0,submitted=false;
 await askSequence({kind:"ask",id,question,links:[src],once:1},async req=>{
   calls++;
   return chatRequest(req,auth,async(_,opts)=>{
     const body=JSON.parse(String(opts?.body));
     assert.equal(body.once,1);assert.equal(body.question,question);submitted=true;
     return Response.json({sessionId:id,status:"insufficient_context",answer:"No evidence",citations:[],
       linked:[{id:src,title:"Intro",count:1,turns:[{n:1,id:turn}]}]});
   });
 },()=>{},()=>{});
 assert.equal(calls,1);assert.equal(submitted,true);
});
