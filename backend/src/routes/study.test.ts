import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {studyGuide,studyPassages} from "@second-brain/shared/src/study.mjs";
import {studyRoute} from "./study.js";
import {explainPassage,validateLesson} from "../services/study.js";
import {buildServer} from "../index.js";

const id="12345678-1234-4234-8234-123456789012";
const path="/items/"+id+"/study";
const raw="An ocean is a large body of water.\r\n\r\n  For example, the Pacific covers a vast area.\n\nLast passage.";
const lesson={concept:"Ocean",explanation:"A body of water.",example:"",quote:"a large body of water"};
const source=(text=raw)=>({source_type:"text",status:"ready",extracted_text:text});
const options={ajv:{customOptions:{removeAdditional:false}}};

test("a real registered study endpoint requires a bearer session",async t=>{
  const app=buildServer();t.after(()=>app.close());
  const r=await app.inject({url:path,method:"POST",payload:{action:"guide"}});
  assert.equal(r.statusCode,401);
  assert.match(String(r.headers["cache-control"]),/no-store/);
});
test("paragraph and Unicode anchors round-trip to the saved text without normalization",()=>{
  const text=raw+"\n\n"+"क".repeat(639)+"🧠 सीखना। ".repeat(151);
  for(const kind of ["pdf","article","text","image","audio","video"]){
    const rows=studyPassages({...source(text),source_type:kind});
    assert.equal(rows[0].kind,"Definition");
    assert.equal(rows[1].kind,"Example");
    for(const row of rows){
      assert.equal(row.text,text.slice(row.start,row.end));assert.ok(row.text.length<=640);
      assert.ok(!/[\uD800-\uDFFF]/u.test(row.text));
      assert.equal(row.seconds,undefined);
    }
  }
});
test("actual media times are used when available and malformed cues fall back to text",()=>{
  const src={...source(),source_type:"video",video_cues:[{start:12.4,end:19,text:"  Spoken material. "}]};
  const [cue]=studyPassages(src);
  assert.equal(cue.cue,0);assert.equal(cue.seconds,12.4);assert.equal(cue.start,2);
  src.video_cues[0].end=2;
  assert.equal(studyPassages(src)[0].seconds,undefined);
});
test("late evidence remains searchable in large inputs, with bounded response pages",()=>{
  const rows=studyPassages(source("A sentence about tools. ".repeat(20000)+"\n\nशिक्षा means education."));
  const first=studyGuide(rows);
  assert.ok(first.pages>90);assert.equal(first.passages.length,6);
  assert.ok(first.overview.length<=3);
  assert.equal(studyGuide(rows,0,"शिक्षा").passages[0].index,rows.length-1);
  assert.equal(studyGuide(rows,999999).passages.at(-1)?.index,rows.length-1);
  assert.equal(studyGuide(rows,0,"UNSAVED").matched,0);
});
test("owner isolation and stale-source checks happen before sending anything to the model",async t=>{
  const app=Fastify(options);t.after(()=>app.close());
  let text=raw,owner="A",enabled=true;
  const seen:string[]=[];
  await studyRoute(app,{
    authenticate:async req=>{req.user={id:owner,email:null};},enabled:()=>enabled,
    read:async (uid,key)=>uid==="A"&&key===id?source(text):null,
    explain:async s=>{seen.push(s);return lesson;},
  });
  const post=(payload:object)=>app.inject({method:"POST",url:path,payload});
  const guide=(await post({action:"guide"})).json();
  const explain={action:"explain",index:0,revision:guide.revision};
  assert.equal(guide.total,3);assert.equal(guide.ai,true);
  assert.equal((await post({...explain,index:9})).statusCode,400);
  assert.equal((await post({...explain,owner:"A"})).statusCode,400);
  assert.equal((await post({action:"explain",index:0})).statusCode,400);
  assert.equal((await post({...explain,text:"forged"})).statusCode,400);
  owner="B";
  assert.equal((await post({action:"guide"})).statusCode,404);
  assert.equal((await post(explain)).statusCode,404);
  owner="A";text="This has changed.";
  assert.equal((await post(explain)).statusCode,409);
  text=raw;enabled=false;
  assert.equal((await post(explain)).statusCode,403);
  assert.equal((await post({action:"guide"})).json().ai,false);
  enabled=true;assert.deepEqual(seen,[]);
  assert.equal((await post(explain)).json().lesson.concept,"Ocean");
  assert.deepEqual(seen,[raw.split("\r")[0]]);
});
test("readiness, empty OCR, temporary faults and bad requests fail explicitly",async t=>{
  const app=Fastify(options);t.after(()=>app.close());
  let mode="waiting";
  await studyRoute(app,{
    authenticate:async req=>{req.user={id:"x",email:null};},
    read:async ()=>{if(mode==="fault")throw Error("secret");return {...source(" "),status:mode};},
  });
  const post=(payload:object)=>app.inject({method:"POST",url:path,payload});
  for(const payload of [{action:"guide",query:"x".repeat(141)},{action:"guide",page:-1},{action:"unknown"}])
    assert.equal((await post(payload)).statusCode,400);
  assert.equal((await post({action:"guide"})).statusCode,409);
  mode="ready";assert.equal((await post({action:"guide"})).statusCode,422);
  mode="fault";const res=await post({action:"guide"});
  assert.equal(res.statusCode,503);assert.ok(!res.body.includes("secret"));
});
test("invalid or unsupported model output cannot be passed off as a real quotation",async()=>{
  for(const invalid of [{...lesson,quote:"this never existed"},{...lesson,quote:"a"},{...lesson,link:"bad"},{...lesson,example:"https://outside.invalid"},{...lesson,concept:""}])
    assert.throws(()=>validateLesson(invalid,raw));
  const result=await explainPassage(raw,async(url,init)=>{
    assert.equal(url,"http://127.0.0.1:11434/api/chat");assert.equal(init?.redirect,"error");
    const data=JSON.parse(String(init?.body));
    assert.equal(data.model,"qwen3:4b");assert.equal(data.stream,false);
    assert.deepEqual(JSON.parse(data.messages[1].content),{passage:raw});
    return Response.json({done:true,done_reason:"stop",message:{content:JSON.stringify(lesson)}});
  });
  assert.deepEqual(result,lesson);
  await assert.rejects(explainPassage(raw,async()=>Response.json({done:true,done_reason:"length"})));
});
test("concurrent model work is bounded and failures release capacity",async t=>{
  const app=Fastify(options);t.after(()=>app.close());
  function gate(){
    let resolve!:()=>void;
    const promise=new Promise<void>(ready=>{resolve=ready});
    return {resolve,promise};
  }
  const start=gate(),finish=gate();
  let calls=0;
  await studyRoute(app,{
    authenticate:async req=>{req.user={id:"x",email:null};},enabled:()=>true,read:async()=>source(),
    explain:async()=>{if(++calls===1){start.resolve();await finish.promise;throw Error("private");}return lesson;},
  });
  const post=async(payload:object)=>await app.inject({method:"POST",url:path,payload});
  const {revision}=(await post({action:"guide"})).json();
  const body={action:"explain",revision,index:0};
  const first=post(body);await start.promise;
  assert.equal((await post(body)).statusCode,429);
  finish.resolve();assert.equal((await first).statusCode,503);
  assert.equal((await post(body)).statusCode,200);
});
