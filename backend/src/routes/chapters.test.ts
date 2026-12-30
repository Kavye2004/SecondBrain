import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {chapterPage,locationOf,chapterText} from "@second-brain/shared/src/chapters.mjs";
import {studyRoute} from "./study.js";
import {teachChapter,validateDeepLesson} from "../services/chapter-lesson.js";
import {verifyAnswer} from "../services/evidence.js";
import {buildServer} from "../index.js";

const source=(extracted_text:string)=>({source_type:"pdf",status:"ready",extracted_text});
const raw="  Chapter I: Recall\r\nRecall is a skill. 🧠\r\n  अध्याय २\r\nदोहराना।\r\n\r\n# Examples\nFor example, test yourself.";
const lesson={steps:[{point:"Recall can be learned.",source:1},{point:"Practice recalling.",source:1}],
  question:"What is recall?",answer:{point:"A skill.",source:1}};
const id="12345678-1234-4234-8234-123456789012";
const url="/items/"+id+"/study";

test("OCR, mixed headings, UTF-16 anchors and category boundaries",()=>{
  for(const [index,name] of ["Chapter I: Recall","अध्याय २","Examples"].entries()){
    const page=chapterPage(source(raw),index)!;
    assert.equal(page.title,name);
    assert.equal(page.total,3);
    assert.equal(page.notes.length,1);
    const note=page.notes[0];
    assert.equal(note.kind,["Definition","Passage","Example"][index]);
    assert.equal(note.text,raw.slice(note.start,note.end));
  }
  assert.equal(chapterPage(source(raw),3),null);
  assert.equal(chapterPage(source(" ")),null);
});
test("unstructured text, continuation and outline pagination preserve every paragraph",()=>{
  const rows=Array.from({length:68},(_,i)=>"Paragraph "+i);
  for(const prefix of ["","# A book\n"]){
    const s=source(prefix+rows.join("\n\n"));
    const pages=Array.from({length:14},(_,i)=>chapterPage(s,i)!);
    assert.deepEqual(pages.flatMap(p=>p.notes.map(n=>n.text)),rows);
    assert.equal(pages[12].outline.length,2);
    assert.equal(pages[12].outline[0].index,12);
    assert.equal(pages[12].title,prefix?"A book":"Study set 13");
    assert.equal(pages[12].part,prefix?13:1);
    assert.equal(pages[12].printed,!!prefix);
  }
});
test("video cues use actual timestamps and text export separates AI",()=>{
  const text="Unit 2\nRecall is a skill.";
  const page=chapterPage({source_type:"video",extracted_text:null,video_cues:[{text,start:89.8,end:98}]})!;
  const row=page.notes[0];
  assert.equal(row.cue,0);
  assert.equal(text.slice(row.start,row.end),row.text);
  assert.equal(locationOf(row),"1:29");
  assert.match(chapterText("Lecture",page),/1:29 · Recall is a skill\./);
  assert.doesNotMatch(chapterText("Lecture",page),/AI explanation/);
  assert.match(chapterText("Lecture",page,lesson),/A skill\. \[1\]/);
});
test("chapter and teaching endpoints require authentication",async t=>{
  const api=buildServer();t.after(()=>api.close());
  for(const action of ["chapter","teach"]){
    assert.equal((await api.inject({url,method:"POST",payload:{action,index:0,revision:"0".repeat(64)}})).statusCode,401);
  }
});
test("read without AI, reject foreign, invalid, stale and injected requests, teach one window",async t=>{
  const api=Fastify({ajv:{customOptions:{removeAdditional:false}}});t.after(()=>api.close());
  let owner="A",enabled=false,text=raw;
  const calls:string[][]=[];
  await studyRoute(api,{authenticate:async req=>{req.user={id:owner,email:null}},enabled:()=>enabled,
    read:async(uid,key)=>uid==="A"&&key===id?source(text):null,
    teach:async texts=>{calls.push(texts);return lesson}});
  const post=(payload:object)=>api.inject({url,method:"POST",payload});
  const page=await post({action:"chapter",index:0});
  assert.equal(page.statusCode,200);
  assert.equal(page.json().ai,false);
  assert.match(String(page.headers["cache-control"]),/no-store/);
  const teach={action:"teach",index:0,revision:page.json().revision};
  assert.equal((await post(teach)).statusCode,403);
  enabled=true;owner="B";
  assert.equal((await post(teach)).statusCode,404);
  owner="A";text+=" changed";
  assert.equal((await post(teach)).statusCode,409);
  text=raw;
  for(const payload of [{...teach,index:88},{...teach,text:"Injected"},{action:"teach",index:0}]){
    assert.equal((await post(payload)).statusCode,400);
  }
  assert.equal(calls.length,0);
  assert.deepEqual((await post(teach)).json().lesson,lesson);
  assert.deepEqual(calls,[["Recall is a skill. 🧠"]]);
});
test("teaching constrains local input and rejects malformed, fabricated or incomplete references",async()=>{
  for(const change of [{steps:[]},{steps:[lesson.steps[0],lesson.steps[0]]},{answer:{point:"Fact",source:2}},
    {extra:1},{question:"https://example.org"},{answer:{point:"Answer [2]",source:1}}]){
    assert.throws(()=>validateDeepLesson({...lesson,...change},1));
  }
  await assert.rejects(teachChapter(["x".repeat(641)]));
  await assert.rejects(teachChapter(["x"],async()=>Response.json({done:false})));
  assert.deepEqual(await teachChapter(["Recall is a skill."],async(url,init)=>{
    assert.equal(String(url),"http://127.0.0.1:11434/api/chat");
    const req=JSON.parse(String(init?.body));
    assert.deepEqual(req.format.properties.answer.properties.source.enum,[1]);
    return Response.json({done:true,done_reason:"stop",message:{content:JSON.stringify(lesson)}});
  }),lesson);
});
test("comparison IDs preserve exact owner-scoped sentences and require every label",async t=>{
  const sources=[{label:1,passage:"North trail. It takes one hour."},{label:2,passage:"South trail takes two hours."}];
  let evidence:unknown=[2,3];
  let supported=true;
  t.mock.method(globalThis,"fetch",async(_url:string,init:RequestInit)=>{
    const req=JSON.parse(String(init.body));
    assert.deepEqual(req.format.properties.evidence.items,{type:"integer",enum:[1,2,3]});
    const content=JSON.parse(req.messages[1].content);
    assert.deepEqual(content.catalog,[
      {id:1,label:1,quote:"North trail."},{id:2,label:1,quote:"It takes one hour."},
      {id:3,label:2,quote:"South trail takes two hours."}]);
    return Response.json({done:true,done_reason:"stop",message:{content:JSON.stringify({supported,evidence})}});
  });
  const check=()=>verifyAnswer("Compare the trails","The north path is faster.",sources,undefined,undefined,true);
  assert.deepEqual(await check(),[1,2]);
  for(evidence of [[1,2],[1,1],[2],[0,3],[2,4],["1",3],[1.1,3],[2,3,3],
    [{label:1,quote:sources[1].passage},{label:2,quote:"Invented."}]]){
    assert.deepEqual(await check(),[]);
  }
  supported=false;evidence=[1,3];assert.deepEqual(await check(),[]);
});
