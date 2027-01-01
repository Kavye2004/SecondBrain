import test from "node:test";
import assert from "node:assert/strict";
import {chatRequest} from "../../frontend/app/chat-api";
const id="11111111-1111-4111-8111-111111111111",project={id,nested:true};
const auth={token:"fixture",api:"http://fixture"};
test("create project chat atomically, preserve scope, reject tampered response",async()=>{
 const input={kind:"ask" as const,id:null,question:"bus",project};
 const result={status:"answered",answer:"Ten",citations:[{label:1,item_id:id,source_type:"text",title:null,excerpt:"Ten"}],
   project:{...project,name:"Trips",count:8},sessionId:id};
 const reply=await chatRequest(input,auth,async (url,init)=>{
  assert.equal(url,"http://fixture/chat");
  assert.deepEqual(JSON.parse(String(init?.body)),{question:"bus",project});
  return Response.json(result);
 });
 assert.ok("turn" in reply);assert.equal(reply.turn.result.project?.name,"Trips");
 const fail=await chatRequest(input,auth,async()=>Response.json({...result,project:{...result.project,nested:false}}));
 assert.ok("error" in fail);
});

test("reply preferences travel separately from project, source, and linked questions",async()=>{
 const base={kind:"ask" as const,id:null,question:"/brief मराठी notes?",style:{mode:"teach",detail:"deep",format:"bullets"} as const};
 const common={status:"insufficient_context",answer:"No evidence",citations:[],sessionId:id};
 const source="21111111-1111-4111-8111-111111111111";
 const selection={mode:"ask" as const,ids:[source]};
 for(const [input,result] of [
   [{...base,project},{...common,project:{...project,name:"Trips",count:1}}],
   [{...base,id,selection},{...common,selection}],
   [{...base,links:[source],once:1},{...common,linked:[{id:source,title:"Revision",count:1,turns:[{id,n:1}]}]}]
 ] as const){
   const sent=await chatRequest(input,auth,async(_url,init)=>{
     const body=JSON.parse(String(init?.body));
     assert.equal(body.question,base.question);assert.deepEqual(body.style,base.style);
     return Response.json(result);
   });
   assert.ok("turn" in sent);
 }
 let calls=0;
 const blocked=await chatRequest({...base,question:"/brief /deep Conflict?"},auth,async()=>{calls++;return Response.json({})});
 assert.ok("error" in blocked);assert.equal(calls,0);
});
