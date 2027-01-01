import assert from "node:assert/strict";
import {test} from "node:test";
import Fastify from "fastify";
import {answerPlan,resolveBehaviour,validStyle,styleCommand} from "@second-brain/shared/src/reply-style.mjs";
import {validLink} from "@second-brain/shared/src/linked-chat.mjs";
import {askSelected,priorQuestion} from "./scoped-chat.js";
import {generateAnswer} from "./rag-chat.js";
import {followUpTopic,refersToTopic} from "./chat-context.js";
import {chatRoute} from "../routes/chat.js";

const id="11111111-1111-4111-8111-111111111111";
const selection={mode:"ask" as const,ids:[id]};
test("Auto handles English, Hindi and Hinglish cues and leaves ambiguous requests alone",()=>{
 for(const q of ["How many lessons?","When did it start?","कहाँ है?","Class kab hai?","Meeting kitne baje hai?"])
   assert.equal(answerPlan(q).kind,"direct",q);
 for(const q of ["Why is this useful?","How does it work?","इसे कैसे याद करें?","Memory kaise kaam karti hai?","Explain memory."])
   assert.equal(answerPlan(q).kind,"teach",q);
 for(const q of ["What is memory?","Recall.","I saw a teacher."])assert.equal(answerPlan(q).kind,"standard");
 assert.equal(answerPlan("Why?","direct").kind,"direct");
 assert.equal(answerPlan("Where?","teach").kind,"teach");
});
test("mode commands override the matching field, reject conflicts and stay out of saved preferences",()=>{
 const style={mode:"teach" as const,detail:"deep" as const,format:"bullets" as const};
 assert.deepEqual(resolveBehaviour("/DIRECT /brief कब?",style),
   {ok:true,message:"कब?",settings:{mode:"direct",detail:"brief",format:"bullets"}});
 assert.deepEqual(resolveBehaviour("/auto /auto Query",style),{ok:true,message:"Query",settings:{...style,mode:"auto"}});
 for(const input of ["/teach /direct question","/auto /teach question","/teach"]){
   assert.equal(resolveBehaviour(input).ok,false);
 }
 assert.equal(validStyle({mode:"bad"}),false);
 assert.equal(styleCommand({op:"save",revision:0,style}),false);
 const cmd={op:"send",target:null,project:null,sources:[id],question:"Test",style};
 assert.ok(validLink(cmd));assert.ok(!validLink({...cmd,style:{mode:"admin"}}));
});
test("follow-ups strip old commands and explicit changes of topic stop an old citation chain",()=>{
 const original={question:"/teach /brief What is recall?",result:{status:"answered",citations:[{item_id:id}],selection}};
 assert.equal(priorQuestion(original,selection),"What is recall?");
 assert.equal(priorQuestion(original,{...selection,ids:[crypto.randomUUID()]}),undefined);
 for(const question of ["Iska example do","इसका मतलब क्या है?","What about its uses?"]){
   assert.ok(refersToTopic(question));
   assert.equal(followUpTopic([{...original,question},original])?.question,"What is recall?");
 }
 for(const q of ["New topic: how does it work?","Naya topic, iska meaning kya hai?","नया विषय अब इसका क्या होगा?","Where are my files?"]){
   assert.ok(!refersToTopic(q),q);
   assert.equal(followUpTopic([{...original,question:q},original])?.question,q);
 }
});
test("chat API validates modes before retrieval and passes only the current clean question",async t=>{
 const app=Fastify({ajv:{customOptions:{removeAdditional:false}}});
 t.after(()=>app.close());
 let called=0;
 await chatRoute(app,{enabled:()=>true,authenticate:async r=>{r.user={id,email:null}},ask:async(owner,q,s)=>{
  called++;assert.equal(owner,id);assert.equal(q,"Memory kya hai?");
  assert.deepEqual(s,{mode:"teach",format:"bullets"});
  return {status:"insufficient_context",answer:"Unknown",citations:[]};
 }});
 const send=(mode:string,question:string)=>app.inject({method:"POST",url:"/chat",payload:{question,style:{mode,format:"bullets"}}});
 assert.equal((await send("other","anything")).statusCode,400);
 assert.equal((await send("auto","/teach /direct Question")).statusCode,400);
 assert.equal(called,0);
 assert.equal((await send("direct","/teach Memory kya hai?")).statusCode,200);
 assert.equal(called,1);
});
test("generation changes instructions only, keeps the source boundary and avoids an extra Auto retry",async t=>{
 const prompts:string[]=[];
 const sources=[{label:1,passage:"The archive opens on Friday."}];
 t.mock.method(globalThis,"fetch",async(_url:unknown,init:RequestInit)=>{
   const body=JSON.parse(String(init.body)),prompt=body.messages[0].content;
   prompts.push(prompt);
   const data=JSON.parse(body.messages[1].content);
   assert.deepEqual(data.sources,sources);
   const result=body.format.required.includes("span")?{span:"",label:0}:{status:"insufficient_context",answer:"",citations:[]};
   return Response.json({done:true,done_reason:"stop",message:{content:JSON.stringify(result)}});
 });
 await generateAnswer("When does it open?",sources,{mode:"auto"});
 assert.equal(prompts.length,2);assert.match(prompts[0],/Lead with the requested fact/);
 await generateAnswer("Why?",sources,{mode:"teach",detail:"brief"},undefined,"ask");
 assert.equal(prompts.length,3);assert.match(prompts[2],/Teach the idea/);
 assert.match(prompts[2],/one or two short sentences/);
 for(const p of [prompts[0],prompts[2]])assert.match(p,/only facts directly supported/);
});
test("Teach cannot override a rejected citation or a missing source",async()=>{
 for(const labels of [[],[2],[1]]){
   const result=await askSelected(id,"What time?",{mode:"teach"},selection,undefined,{
     ready:async()=>[id],embed:async()=>[],ranked:async()=>[{id,title:null,source_type:"text",passage:"Seven.",similarity:1}],
     generate:async()=>({status:"answered",answer:"Seven.",citations:[1]}),review:async()=>labels
   });
   assert.equal(result.status,labels[0]===1?"answered":"insufficient_context");
   assert.equal(result.citations.length,labels[0]===1?1:0);
 }
});
