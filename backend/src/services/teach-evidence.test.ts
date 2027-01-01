import test from "node:test";
import assert from "node:assert/strict";
import {askSelected} from "./scoped-chat.js";
import {reasonCandidate} from "./teach-evidence.js";
const id=crypto.randomUUID(),selection={mode:"ask" as const,ids:[id]};
const question="Explain why the reading room opens first.";
const fact="The librarian opens the reading room first so students can study before class.";
const passage="The Hill Library opens at 9 am. "+fact;
const row={id,title:null,source_type:"text",passage,similarity:1};
const deps={ready:async()=>[id],ranked:async()=>[row],embed:async()=>[],
 generate:async()=>({status:"insufficient_context",citations:[],answer:""})};
test("the reported Teach abstention retries an exact sentence with independent review",async()=>{
 let seen=0;
 const result=await askSelected("owner",question,{mode:"teach"},selection,undefined,{...deps,review:async(q,a,s)=>{
   seen++;assert.equal(q,question);assert.equal(a,fact);assert.deepEqual(s,[{label:1,passage}]);return [1];
 }});
 assert.equal(seen,1);assert.equal(result.answer,fact);assert.equal(result.citations[0].item_id,id);
});
test("a rejected draft can only be replaced by independently verified evidence",async()=>{
 const answers:string[]=[];
 const result=await askSelected("owner",question,{mode:"teach"},selection,undefined,{
  ...deps,generate:async()=>({status:"answered",answer:"Unsupported claim",citations:[1]}),
  review:async(_q,a)=>{answers.push(a);return a===fact?[1]:[]}
 });
 assert.deepEqual(answers,["Unsupported claim",fact]);assert.equal(result.answer,fact);
});
test("no rescue for missing facts, ambiguity, foreign labels or unverified answers",async()=>{
 for(const s of [fact+" "+fact,"The room opens first.","The room is available because of repairs."])
  assert.equal(reasonCandidate(question,s),undefined);
 for(const review of [async()=>[],async()=>[2],async()=>{throw Error()}]){
   const r=await askSelected("owner",question,{mode:"teach"},selection,undefined,{...deps,review});
   assert.equal(r.status,"insufficient_context");assert.deepEqual(r.citations,[]);
 }
 let calls=0;
 for(const [q,mode,prior] of [[question,"direct",undefined],["When does the Hill Library close?","auto",undefined],
    [question,"teach","Earlier query"]] as const){
   await askSelected("owner",q,{mode},selection,prior,{...deps,review:async()=>{calls++;return [1]}});
 }
 assert.equal(calls,0);
});

test("17.1 log replay uses a distinct relationship check after the generic reviewer rejects a draft",async t=>{
 const stages:string[]=[];
 const messages:string[]=[];
 t.mock.method(globalThis,"fetch",async(url:unknown,init:RequestInit)=>{
   assert.equal(url,"http://127.0.0.1:11434/api/chat");
   const req=JSON.parse(String(init.body)),input=JSON.parse(req.messages[1].content);
   assert.equal(req.model,"qwen3:4b");
   messages.push(req.format.required[0]);
   if(input.quote){
     assert.equal(input.event,"The librarian opens the reading room first");
     assert.equal(input.reason,"students can study before class.");
     assert.equal(input.passage,passage);
   }
   return Response.json({done:true,done_reason:"stop",message:{content:JSON.stringify(
     input.quote?{relation:"purpose"}:{supported:false,evidence:[]}
   )}});
 });
 for(const answer of ["It opens first so students have time to study.",fact]){
   const result=await askSelected("owner",question,{mode:"teach"},selection,undefined,{
     ...deps,generate:async()=>({status:"answered",citations:[1],answer}),trace:s=>stages.push(s)
   });
   assert.equal(result.answer,fact);
   assert.equal(result.citations[0].excerpt,passage);
   assert.equal(result.citations[0].item_id,id);
 }
 assert.deepEqual(messages,["supported","relation","supported","relation"]);
 assert.ok(stages.includes("review-unsupported"));assert.ok(stages.includes("teach-relation-purpose"));
});
test("an invalid, rejected or incomplete relation cannot manufacture support",async t=>{
 let value:unknown;
 t.mock.method(globalThis,"fetch",async()=>Response.json(value));
 for(const payload of [{relation:"unsupported"},{relation:"cause"},{relation:"purpose",extra:"text"},
  {supported:true},null,"bad"]){
  value={done:true,done_reason:"stop",message:{content:JSON.stringify(payload)}};
  const r=await askSelected("owner",question,{mode:"teach"},selection,undefined,deps);
  assert.equal(r.status,"insufficient_context");assert.deepEqual(r.citations,[]);
 }
 value={done:false,message:{content:'{"relation":"purpose"}'}};
 assert.equal((await askSelected("owner",question,{mode:"teach"},selection,undefined,deps)).status,"insufficient_context");
});
test("a different reason works without relying on fixture wording",async t=>{
 const text="The gate closes early because heavy rain floods the trail.";
 t.mock.method(globalThis,"fetch",async()=>Response.json({done:true,done_reason:"stop",
   message:{content:'{"relation":"cause"}'}}));
 const result=await askSelected("owner","Why does the gate close early?",{mode:"teach"},selection,undefined,
   {...deps,ranked:async()=>[{...row,passage:text}]});
 assert.equal(result.answer,text);
 for(const s of ["The gate does not close early because of rain.","The gate may close early because of rain.",
   "Staff leave early because the gate closes.","The gate closes early because rain falls so paths flood."])
   assert.equal(reasonCandidate("Why does the gate close early?",s),undefined);
});
