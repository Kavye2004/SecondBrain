import {test} from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {collectionCommand} from "@second-brain/shared/src/collections.mjs";
import {collectionsRoute} from "./collections.js";
import {buildServer} from "../index.js";

const id=crypto.randomUUID(),file=crypto.randomUUID(),chat=crypto.randomUUID();
const batch={files:[file],chats:[chat]};
test("collections require authentication",async t=>{
 const app=buildServer();t.after(()=>app.close());
 const r=await app.inject({method:"POST",url:"/collections",payload:{op:"list"}});
 assert.equal(r.statusCode,401);
});
test("collections validate exact commands and mixed batches",()=>{
 for(const c of [{op:"create",name:"Study",...batch},{op:"rename",id,name:"Quiz"},
  {op:"archive",id},{op:"restore",id},{op:"add",id,...batch},{op:"remove",id,...batch}])assert.ok(collectionCommand(c));
 for(const c of [null,[],{op:"list",user_id:id},{op:"delete",id},{op:"create",name:"",...batch},{op:"create",name:"x\ny",...batch},
  {op:"archive",id,force:true},{op:"rename",id,name:" x"},{op:"remove",id,files:[],chats:[]},
  {op:"add",id,files:[file,file.toUpperCase()],chats:[]},{op:"add",id,chats:[chat],files:Array.from({length:100},()=>crypto.randomUUID())},
  {op:"add",id,files:["bad"],chats:[]}])assert.equal(collectionCommand(c),false);
});
test("collection API binds owners, rejects injected owner, suppresses database details",async t=>{
 const app=Fastify();t.after(()=>app.close());
 let n=0;
 await collectionsRoute(app,{authenticate:async req=>{req.user={id:"verified",email:null}},
  execute:async(owner,c)=>{n++;assert.equal(owner,"verified");if(c.op==="list")throw Error("sensitive");return {changed:id,groups:[],chats:[]}}});
 const post=(payload:object)=>app.inject({method:"POST",url:"/collections",payload});
 assert.equal((await post({op:"list",owner:"another"})).statusCode,400);
 assert.equal(n,0);
 const res=await post({op:"add",id,...batch});
 assert.equal(res.statusCode,200);assert.match(String(res.headers["cache-control"]),/no-store/);
 const err=await post({op:"list"});assert.equal(err.statusCode,503);assert.doesNotMatch(err.body,/sensitive/);
});
