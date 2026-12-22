import assert from "node:assert/strict";
import {test} from "node:test";
import {lookupNote} from "./note-lookup.js";
import {askSavedItems} from "./rag-chat.js";
import {followUpTopic,refersToTopic} from "./chat-context.js";

const note={id:"one",user_id:"user",title:null,status:"ready",source_type:"text",
  extracted_text:"My archive slides are stored in a blue travel case on the third rack of the studio cabinet. The case bears a striped emblem."};
const where="Where are my archive slides?";
const identify="How can I identify it?";
const topic={question:where,itemId:note.id};
const lookup:typeof lookupNote=(user,q,t)=>lookupNote(user,q,t,async()=>[note]);
const skip=async()=>assert.fail("no model or vector needed");

test("a complete chain works without vector hits and cannot invent an insurance date",async()=>{
  const turns:{question:string;result:Awaited<ReturnType<typeof askSavedItems>>}[]=[];
  for(const [q,expect] of [[where,"in a blue travel case on the third rack of the studio cabinet"],
    ["Which rack is it on?","third rack"],[identify,"The case bears a striped emblem."],["When was it insured?",""]]){
    const last=refersToTopic(q)?followUpTopic(turns):undefined;
    if(q!==where)assert.equal(last?.itemId,"one");
    const result=await askSavedItems("user",q,{},expect?skip:async()=>[],skip,last,undefined,lookup);
    if(expect) {
      assert.equal(result.answer,expect);
      assert.equal(result.citations[0].item_id,"one");
      assert.ok(result.citations[0].excerpt.includes(expect));
    } else {
      assert.equal(result.status,"insufficient_context");
      assert.deepEqual(result.citations,[]);
    }
    turns.unshift({question:q,result});
  }
});

test("an explicit named container remains identifiable after a colour question",async()=>{
  const row={...note,extracted_text:"I have kept my emergency house keys inside a small purple box on the second shelf of my bedroom cupboard. The box has a golden sticker."};
  const result=await lookupNote("user","How can I recognise it?",{...topic,question:"What colour is the box?",recentQuestion:"Which shelf is it on?"},async()=>[row]);
  assert.equal(result?.kind==="fact" && result.answer,"The box has a golden sticker.");
});

test("other possessions and locations generalize without sample answers",async()=>{
  const row={...note,extracted_text:"I keep my spare reeds inside a tin beside the piano. The tin carries a silver label."};
  const result=await lookupNote("user",identify,{...topic,question:"Where do I keep my spare reeds?"},async()=>[row]);
  assert.equal(result?.kind==="fact" && result.answer,"The tin carries a silver label.");
});

test("wrong owners, absent, unfinished and different source records never supply the reference",async()=>{
  for (const props of [{user_id:"other"},{status:"processing"},{source_type:"article"},{id:"other"}])
    assert.equal(await lookupNote("user",identify,topic,async()=>[{...note,...props}]),undefined);
  assert.equal(await lookupNote("user",where,undefined,async()=>[]),undefined);
  assert.equal(await lookupNote("user",where,undefined,async()=>Array(51).fill(note)),undefined);
});

test("negative, unrelated, conflicting, or ambiguous facts are not fast answers",async()=>{
  for(const end of ["The rack bears a red emblem.","The case has no emblem.","The case has a label. The case has a tag.","The case formerly had a red emblem."]){
    assert.equal(await lookupNote("user",identify,topic,async()=>[{...note,extracted_text:"My archive slides are in the case. "+end}]),undefined);
  }
  assert.equal((await lookupNote("user",where,undefined,async()=>[note,{...note,id:"two",extracted_text:"My archive slides are in a vault."}]))?.kind,"ambiguous");
  assert.equal(await lookup("user",identify,{...topic,alternatives:["two"]}),undefined);
  assert.equal(await lookup("user","When did I purchase it?",topic),undefined);
});

test("the entire five-turn flow preserves the named container across a shelf question",async()=>{
  for (const space of [" ","  ","\u00a0","\n"]) {
    const text="I have kept my emergency house keys inside a small purple box on the second shelf of my bedroom cupboard. The box has a golden sticker."
      .replace("small purple","small"+space+"purple").replace("golden sticker","golden"+space+"sticker");
    const row={...note,extracted_text:text};
    const read:typeof lookupNote=(o,q,t)=>lookupNote(o,q,t,async()=>[row]);
    const turns:{question:string;result:Awaited<ReturnType<typeof askSavedItems>>}[]=[];
    for(const [question,expected] of [
      ["Where are my emergency house keys?","inside a small purple box on the second shelf of my bedroom cupboard"],
      ["What colour is the box?","purple"],["Which shelf is it on?","second shelf"],
      ["How can I recognise it?","The box has a golden sticker."],["When did I purchase it?",""]
    ]) {
      const anchor=refersToTopic(question)?followUpTopic(turns):undefined;
      const colour=expected==="purple";
      const result=await askSavedItems("user",question,{},async()=>colour?[{...row,passage:text,similarity:.8}]:[],
        async()=>({status:"answered",answer:"purple",citations:[1]}),anchor,undefined,read);
      if (expected) {
        assert.equal(result.answer.replace(/\s+/g," "),expected);
        assert.equal(result.citations[0].excerpt,text);
        assert.equal(result.citations[0].item_id,row.id);
      } else assert.equal(result.status,"insufficient_context");
      turns.unshift({question,result});
    }
  }
});

test("reflowed text never combines a correction with a location",async()=>{
  const row={...note,extracted_text:"My archive slides are in the case\nactually moved to a trunk."};
  assert.equal(await lookupNote("user",where,undefined,async()=>[row]),undefined);
});
