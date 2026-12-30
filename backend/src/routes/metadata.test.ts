import {test} from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {metadataCommand,parseTags} from "@second-brain/shared/src/metadata.mjs";
import {metadataRoute} from "./metadata.js";
import {buildServer} from "../index.js";
const id=crypto.randomUUID(),url="/items/metadata",read={op:"read",id},edit={op:"edit",id,version:1};
test("metadata needs a session",async t=>{
 const app=buildServer();t.after(()=>app.close());
 assert.equal((await app.inject({method:"POST",url,payload:read})).statusCode,401);
});
test("tag normalization, exact edit fields and intentional clears",()=>{
 assert.deepEqual(parseTags(" #Review,review,\n  café ,cafe\u0301 ,#दो"),["Review","café","दो"]);
 for(const cmd of [read,{...edit,summary:""},{...edit,tags:[]},{...edit,summary:null,tags:null}])assert.ok(metadataCommand(cmd));
 for(const cmd of [null,edit,{...edit,tags:["A","a"]},{...edit,tags:["bad,tag"]},{...edit,tags:["#bad"]},
  {...edit,tags:["a".repeat(49)]},{...edit,tags:Array.from({length:25},(_,i)=>String(i))},
  {...edit,version:-1,tags:[]},{...edit,summary:"x".repeat(4001)},{...edit,summary:"\u0000"},{...read,owner:id}])
  assert.equal(metadataCommand(cmd),false);
});
test("owner bound, private responses and safe failure mapping",async t=>{
 const app=Fastify();t.after(()=>app.close());
 let code:string|undefined,who="",count=0;
 await metadataRoute(app,{authenticate:async req=>{req.user={id:"checked",email:null}},
 execute:async(owner,cmd)=>{who=owner;count++;if(code==="boom")throw Error("private");
 return {code:code==="missing"?undefined:code,data:code==="missing"?null:{id:cmd.id,summary:null,tags:[],version:0,manualTags:false,manualSummary:false,suggestedSummary:null,suggestedTags:null}}}});
 const post=(payload:object)=>app.inject({method:"POST",url,payload});
 assert.equal((await post({...read,p_owner:id})).statusCode,400);assert.equal(count,0);
 const ok=await post(read);assert.equal(ok.statusCode,200);assert.equal(who,"checked");
 assert.match(String(ok.headers["cache-control"]),/no-store/);
 for(const [error,status] of Object.entries({SB409:409,P0001:400,PGRST202:503,boom:503})){
  code=error;const r=await post({...edit,tags:[]});assert.equal(r.statusCode,status);assert.doesNotMatch(r.body,/private/);
 }
 code="missing";assert.equal((await post(read)).statusCode,404);
});
