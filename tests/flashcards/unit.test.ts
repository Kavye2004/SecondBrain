import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import {flashcardsRoute} from "../../backend/src/routes/flashcards.js";
import {studyPassages} from "../../shared/src/study.mjs";
import {anchorOf,changeDeck,visibleDeck,validCommand,type Deck} from "../../shared/src/flashcards.mjs";
const source={source_type:"text",extracted_text:"🌊 जल चक्र\n\nWhich changes happen?"};
const rows=studyPassages(source);
const empty={cards:[],revision:0};
const save={op:"save" as const,revision:0,front:"  Where?  ",back:"Here",anchor:anchorOf(rows[1])};
test("create, trim, edit, explicit relink, delete and protect stale writes",()=>{
 const deck=changeDeck(empty,save,rows);
 assert.equal(empty.cards.length,0);
 const {id,front,anchor}=deck.cards[0];
 assert.equal(front,"Where?");
 assert.equal(source.extracted_text.slice(anchor.start,anchor.start+anchor.text.length),anchor.text);
 assert.throws(()=>changeDeck(deck,save,rows),/CONFLICT/);
 const next=changeDeck(deck,{...save,id,revision:1,back:"There",anchor:anchorOf(rows[0])},rows);
 assert.equal(next.cards.length,1);
 assert.equal(next.cards[0].anchor.text,"🌊 जल चक्र");
 assert.equal(next.cards[0].back,"There");
 assert.throws(()=>changeDeck(next,{op:"delete",id:crypto.randomUUID(),revision:2},rows),/CONFLICT/);
 assert.deepEqual(changeDeck(next,{op:"delete",id,revision:2},rows),{revision:3,cards:[]});
});
test("reject blank, invalid, oversized, duplicate and spoofed input",()=>{
 for(const input of [null,{}, {...save,user_id:"other"}, {...save,id:null},{...save,front:"\n "},{...save,back:"\0"},{...save,back:"x".repeat(1201)},{...save,front:"x".repeat(321)},{op:"get",user:1}])assert.equal(validCommand(input),false);
 const deck=changeDeck(empty,save,rows);
 assert.throws(()=>changeDeck(deck,{...save,front:"WHERE?",revision:1},rows),/DUPLICATE/);
 assert.throws(()=>changeDeck({...deck,cards:Array(100).fill(deck.cards[0])},{...save,front:"New",revision:1},rows),/FULL/);
 for(const edit of [{text:"Fake"},{start:2},{index:10},{cue:0,seconds:3}]){
  assert.throws(()=>changeDeck(empty,{...save,anchor:{...save.anchor,...edit}},rows),/SOURCE/);
 }
});
test("exact timestamp and changed evidence retire a card until re-linked",()=>{
 const video=studyPassages({source_type:"video",video_cues:[{start:91.2,end:95,text:"test"}],extracted_text:null});
 const card={...save,anchor:anchorOf(video[0])},deck=changeDeck(empty,card,video);
 assert.equal(deck.cards[0].anchor.seconds,91.2);
 for(const delta of [{seconds:91},{cue:2},{text:"changed"}]){
  const updated=[{...video[0],...delta}];
  assert.equal(visibleDeck(deck,updated).cards[0].stale,true);
  assert.throws(()=>changeDeck(empty,card,updated),/SOURCE/);
  const next=changeDeck(deck,{...card,revision:1,id:deck.cards[0].id,anchor:anchorOf(updated[0])},updated);
  assert.equal(visibleDeck(next,updated).cards[0].stale,false);
 }
});
test("authenticated route binds owner, checks current evidence, strips source and handles database errors",async()=>{
 const app=Fastify(),item=crypto.randomUUID(),owner=crypto.randomUUID();
 let deck:Deck=empty,problem="",calls=0;
 await app.register(flashcardsRoute,{authenticate:async(req,res)=>{
  if(!req.headers.authorization){res.code(401).send({});return}
  req.user={id:owner,email:null};
 },run:async(user,id,cmd)=>{
  calls++;assert.equal(user,owner);assert.equal(id,item);
  if(problem)throw Error(problem);
  if(cmd.op==="get")return {...deck,source,stamp:"secret"};
  assert.equal(cmd.stamp,"secret");assert.equal(cmd.revision,deck.revision);
  deck={revision:cmd.revision+1,cards:cmd.cards};return deck;
 }});
 const post=(payload:object,auth=true)=>app.inject({method:"POST",url:"/items/"+item+"/flashcards",headers:auth?{authorization:"test"}:{},payload});
 try{
  assert.equal((await post(save,false)).statusCode,401);
  assert.equal((await post({...save,owner})).statusCode,400);
  assert.equal(calls,0);
  assert.equal((await post({...save,anchor:{...save.anchor,text:"lie"}})).statusCode,422);
  const reply=await post(save);
  assert.equal(reply.statusCode,200);
  assert.deepEqual(Object.keys(reply.json()).sort(),["cards","revision"]);
  assert.equal(reply.headers["cache-control"],"private, no-store");
  assert.equal((await post(save)).statusCode,409);
  for(const [code,status] of [["SB404",404],["SB409",409],["PGRST202",503],["unknown",503]] as const){
   problem=code;assert.equal((await post({op:"get"})).statusCode,status);
  }
 }finally{await app.close()}
});
