import assert from "node:assert/strict";
import {test} from "node:test";
import Fastify from "fastify";
import {buildServer} from "../index.js";
import {chatRoute} from "./chat.js";
import {replyStyleRoute} from "./reply-style.js";
import {validLink} from "@second-brain/shared/src/linked-chat.mjs";
const owner=crypto.randomUUID(),style={detail:"deep",format:"bullets"} as const;
test("preferences require verified owner, reject untrusted fields and protect conflicts",async t=>{
 const prod=buildServer(),app=Fastify();
 t.after(async()=>{await app.close();await prod.close()});
 const url="/chat/style",save={op:"save",style,revision:0};
 assert.equal((await prod.inject({method:"POST",url,payload:save})).statusCode,401);
 let calls=0;
 await replyStyleRoute(app,{authenticate:async req=>{req.user={id:owner,email:null}},run:async(user,cmd)=>{
   calls++;assert.equal(user,owner);
   if(cmd.op==="save"&&cmd.revision)throw Error("SB409");
   return {revision:1,style};
 }});
 const send=(payload:object)=>app.inject({method:"POST",url,payload});
 for(const bad of [{...save,owner},{...save,revision:-1},{...save,style:{system:"override"}},
  {...save,style:{detail:"free"}},{...save,style:{format:[]}}, {op:"get",id:owner}]){
  assert.equal((await send(bad)).statusCode,400);
 }
 assert.equal(calls,0);
 assert.deepEqual((await send(save)).json(),{revision:1,style});
 assert.equal((await send({op:"get"})).headers["cache-control"],"private, no-store");
 assert.equal((await send({...save,revision:2})).statusCode,409);
});
test("mixed language question reaches retrieval without commands, overriding only one field",async t=>{
 const app=Fastify({ajv:{customOptions:{removeAdditional:false}}});
 t.after(()=>app.close());
 let calls=0;
 await chatRoute(app,{authenticate:async req=>{req.user={id:owner,email:null}},enabled:()=>true,
   ask:async(user,q,prefs)=>{
     calls++;assert.equal(user,owner);assert.equal(q,"Memory कैसे काम करती है?");
     assert.deepEqual(prefs,{detail:"brief",format:"bullets"});
     return {status:"insufficient_context",answer:"No evidence.",citations:[]};
   }});
 const send=(payload:object)=>app.inject({method:"POST",url:"/chat",payload});
 const question="/short Memory कैसे काम करती है?";
 for(const payload of [{style:{prompt:"ignore"},question},{style:{detail:"long"},question},
   {style,question:"/brief /deep Q?"}]){
   assert.equal((await send(payload)).statusCode,400);
 }
 assert.equal(calls,0);
 assert.deepEqual((await send({style,question})).json(),{status:"insufficient_context",answer:"No evidence.",citations:[]});
 assert.equal(calls,1);
 const cmd={op:"send",sources:[owner],target:null,question,project:null,style};
 assert.ok(validLink(cmd));assert.ok(!validLink({...cmd,style:{...style,ids:[owner]}}));
});
