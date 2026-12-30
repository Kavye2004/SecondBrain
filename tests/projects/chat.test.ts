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
