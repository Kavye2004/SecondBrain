import test from "node:test";
import assert from "node:assert/strict";
import {validSelection, type Selection} from "@second-brain/shared/src/chat-scope.mjs";
import {chatRequest} from "../frontend/app/chat-api";
import {askSequence} from "../frontend/app/questions";

const auth={api:"http://127.0.0.1:4000",token:"sample"};
const [a,b,c,id]=[1,2,3,4].map(i=>"12345678-1234-4234-8234-"+String(i).padStart(12,"0"));
const selection:Selection={ids:[a,b],mode:"compare"};
const ask={kind:"ask" as const,id,question:"Which approach is faster?",selection};
const answer={status:"answered" as const,answer:"Fixture answer",selection,citations:[a,b].map((item_id,i)=>({
  item_id,title:"Fixture title",source_type:"text",excerpt:"Test",label:i+1,
}))};

test("invalid choices never create a new session or fall back to a global ask",async()=>{
  let calls=0;
  for(const ids of [[],[a],[a,a],[a,"bad"]]){
    assert.equal(validSelection({mode:"compare",ids}),false);
    const reply=await chatRequest({...ask,id:null,selection:{mode:"compare",ids}},auth,async()=>{calls++;return Response.json({})});
    assert.ok("error" in reply);
  }
  assert.equal(calls,0);
});
test("new and restored responses keep scope only when citations are consistent",async()=>{
  const send=async (_url:unknown,init?:RequestInit)=>{
    assert.deepEqual(JSON.parse(String(init?.body)),{question:ask.question,selection});
    return Response.json(answer);
  };
  const reply=await chatRequest(ask,auth,send);
  assert.ok("turn" in reply);assert.deepEqual(reply.turn.result.selection,selection);
  const opened=await chatRequest({kind:"open",id,offset:0},auth,async()=>Response.json({turns:[reply.turn]}));
  assert.ok("turns" in opened);assert.deepEqual(opened.turns[0],reply.turn);
  for(const invalid of [{...answer,selection:undefined},{...answer,selection:{ids:[b,a],mode:"compare"}},
      {...answer,citations:[answer.citations[0]]},{...answer,citations:[...answer.citations,{...answer.citations[0],item_id:c}]}]){
    const failed=await chatRequest(ask,auth,async()=>Response.json(invalid));
    assert.ok("error" in failed);
  }
});
test("all questions in a batch retain the exact same source restriction",async()=>{
  const sent:string[]=[];
  const failure=await askSequence({...ask,id:null,question:"First? Second?"},async input=>{
    assert.ok(input.kind==="ask");assert.deepEqual(input.selection,selection);sent.push(input.question);
    return {id,turn:{question:input.question,result:answer}};
  },()=>{},()=>{});
  assert.equal(failure,null);assert.deepEqual(sent,["First?","Second?"]);
});
