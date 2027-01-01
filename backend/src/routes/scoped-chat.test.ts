import {test} from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {sessions} from "../db/chat-sessions.js";
import {chatRoute} from "./chat.js";
import {askSelected,priorQuestion,SelectionNotIndexed,SelectionUnavailable} from "../services/scoped-chat.js";
import {generateAnswer} from "../services/rag-chat.js";
import type {Selection} from "@second-brain/shared/src/chat-scope.mjs";

const [a,b,other,session]=[1,2,3,4].map(n=>"12345678-1234-4234-8234-"+String(n).padStart(12,"0"));
const choice:Selection={mode:"compare",ids:[a,b]};
const hit=(id:string)=>({id,source_type:"text",title:"Same title",passage:id===a?"Alpha takes 3 days.":id===b?"Beta takes 4 days.":"Unselected sentence.",similarity:0.76});
const result={status:"answered",answer:"Alpha takes 3 days and Beta takes 4 days.",citations:[1,2]};
const base={
  ready:async()=>[a,b],embed:async()=>[0.5],ranked:async()=>[hit(b),hit(other),hit(a)],
  generate:async()=>result,review:async()=>[1,2],
};

test("owner and selection reach ranking before generation, outsiders never reach draft or review",async()=>{
  const answer=await askSelected("A","Compare durations",{},choice,undefined,{...base,
    ready:async(owner,ids)=>{assert.equal(owner,"A");assert.deepEqual(ids,[a,b]);return ids;},
    ranked:async(owner,vec,n,ids)=>{
      assert.equal(owner,"A");assert.deepEqual(vec,[0.5]);assert.deepEqual(ids,[a,b]);assert.equal(n,2);
      return [hit(other),hit(b),hit(a)];
    },
    generate:async(_q,rows,_s,_p,mode)=>{
      assert.equal(mode,"compare");assert.deepEqual(rows.map(r=>r.passage),[hit(a).passage,hit(b).passage]);
      return result;
    },
    review:async(_q,_answer,rows)=>{
      assert.deepEqual(rows.map(r=>r.passage),[hit(a).passage,hit(b).passage]);
      return [1,2];
    }});
  assert.equal(answer.status,"answered");
  assert.deepEqual(answer.citations.map(r=>r.item_id),[a,b]);
  assert.ok(!JSON.stringify(answer).includes("Unselected"));
});
test("unknown owner, deleted files and stale indexes never broaden retrieval",async()=>{
  let calls=0;
  await assert.rejects(askSelected("B","Test",{},choice,undefined,{...base,ready:async()=>[a],embed:async()=>{calls++;return [];}}),SelectionUnavailable);
  for(const hits of [[hit(other),hit(a)],[hit(b),hit(b)],[hit(b),{...hit(a),similarity:null}]]){
    await assert.rejects(askSelected("A","Test",{},choice,undefined,{...base,ranked:async()=>hits,
      generate:async()=>{calls++;return result;}}),SelectionNotIndexed);
  }
  assert.equal(calls,0);
});
test("every comparison requires independently checked citations from every item",async()=>{
  for(const deps of [{review:async()=>[1]},{review:async()=>[1,3]},{generate:async()=>({...result,citations:[2]})}]){
    const outcome=await askSelected("A","Compare",{},choice,undefined,{...base,...deps});
    assert.equal(outcome.status,"insufficient_context");assert.deepEqual(outcome.citations,[]);
    assert.deepEqual(outcome.selection,choice);
  }
  const single=await askSelected("A","How long?",{},{...choice,mode:"ask"},undefined,{...base,review:async()=>[2]});
  assert.deepEqual(single.citations.map(c=>c.item_id),[b]);
});
test("scoped follow-ups only receive the most recent question for the same mode and IDs",()=>{
  const history={question:"Prior question",result:{...result,selection:choice,citations:[{item_id:a},{item_id:b}]}};
  assert.equal(priorQuestion(history,choice),history.question);
  for(const changed of [{...choice,ids:[b,a]},{...choice,ids:[other,b]},{...choice,mode:"ask" as const}])
    assert.equal(priorQuestion(history,changed),undefined);
  assert.equal(priorQuestion({...history,result:{...history.result,citations:[{item_id:other}]}},choice),undefined);
  assert.equal(priorQuestion(undefined,choice),undefined);
});
test("model protocol uses only supplied evidence and a second pass rejects an invented quote",async t=>{
  let count=0;
  t.mock.method(globalThis,"fetch",async(url:string,init:RequestInit)=>{
    assert.equal(url,"http://127.0.0.1:11434/api/chat");
    const req=JSON.parse(String(init.body));
    assert.equal(req.model,"qwen3:4b");
    assert.ok(!String(init.body).includes("Unselected"));
    const output=++count===1?result:{supported:true,evidence:[{label:1,quote:hit(a).passage},{label:2,quote:"Invented."}]};
    return Response.json({done:true,done_reason:"stop",message:{content:JSON.stringify(output)}});
  });
  const response=await askSelected("A","Compare durations",{},choice,undefined,
    {...base,generate:generateAnswer,review:undefined});
  assert.equal(count,2);assert.equal(response.status,"insufficient_context");
});
test("chat handler rejects malformed selections and saves a selection alongside the correct owner's turn",async t=>{
  const app=Fastify({ajv:{customOptions:{removeAdditional:false}}});t.after(()=>app.close());
  let owner="A",calls=0,stored:unknown;
  await chatRoute(app,{authenticate:async r=>{r.user={id:owner,email:null};}, enabled:()=>true,
    ask:async()=>{throw Error("Unexpected whole-library retrieval");},
    scoped:async(uid,q,settings,selection,prev)=>{
      calls++;if(uid==="B")throw new SelectionUnavailable();
      return askSelected(uid,q,settings,selection,prev,base);
    },
    store:{...sessions,lookup:async uid=>uid==="A"?{custom_title:null}:null,
      save:async(uid,sid,_q,data)=>{assert.equal(uid,"A");assert.equal(sid,session);stored=data;}}});
  const post=(selection:unknown,url="/chat")=>app.inject({method:"POST",url,payload:{question:"Compare durations",selection}});
  for(const value of [null,{},[],{mode:"ask",ids:[]},{mode:"compare",ids:[a]}, {...choice,ids:[a,a]},
      {...choice,mode:"bad"},{...choice,ids:[a,"invalid"]},{...choice,user:"A"},
      {...choice,ids:[1,2,3,4,5,6].map(i=>a.slice(0,-1)+i)}])assert.equal((await post(value)).statusCode,400);
  assert.equal(calls,0);
  const url="/chat/sessions/"+session+"/messages";
  owner="B";assert.equal((await post(choice,url)).statusCode,404);
  assert.equal((await post(choice)).statusCode,409);assert.equal(stored,undefined);
  owner="A";const response=await post(choice,url);
  assert.equal(response.statusCode,200);assert.deepEqual(response.json().selection,choice);assert.deepEqual(response.json(),stored);
});

test("comparison diagnostics identify the failed stage without weakening verification", async()=>{
  for(const [deps,reason] of [
    [{generate:async()=>({...result,citations:[1]})},"draft-missing-sources"],
    [{review:async()=>[1]},"review-incomplete-coverage"],
  ] as const){
    const reasons:string[]=[];
    const response=await askSelected("A","Compare durations",{},choice,undefined,
      {...base,...deps,trace:code=>reasons.push(code)});
    assert.equal(response.status,"insufficient_context");
    assert.deepEqual(response.citations,[]);
    assert.deepEqual(reasons,[reason]);
  }
});

test("style formats only the verified comparison and preserves abstention",async()=>{
 const prefs={format:"bullets",detail:"deep"} as const;
 const yes=await askSelected("A","Compare durations",prefs,choice,undefined,{...base,
   generate:async(_q,_s,p)=>{assert.deepEqual(p,prefs);return result},
   review:async(_q,text)=>{assert.equal(text,result.answer);return [1,2]}});
 assert.equal(yes.answer,"- "+result.answer);
 assert.equal(yes.citations.length,2);
 const no=await askSelected("A","Compare durations",prefs,choice,undefined,{...base,review:async()=>[1]});
 assert.equal(no.status,"insufficient_context");assert.equal(no.citations.length,0);
 assert.ok(!no.answer.startsWith("- "));
});
