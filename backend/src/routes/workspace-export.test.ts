import assert from "node:assert/strict";
import {test} from "node:test";
import Fastify from "fastify";
import {workspaceExportRoute} from "./workspace-export.js";
import {buildServer} from "../index.js";
import {volumes,type Index} from "@second-brain/shared/src/portable.mjs";

const owner=crypto.randomUUID(),id=crypto.randomUUID(),url="/workspace/export";
const file={op:"file",id,trash:false,bin:false};
test("export requires authentication, binds the owner and prevents arbitrary file reads",async t=>{
 const app=Fastify(),prod=buildServer();
 t.after(async()=>{await app.close();await prod.close()});
 assert.equal((await prod.inject({method:"POST",url,payload:file})).statusCode,401);
 let calls=0,downloads=0,ref=owner+"/"+id+".jpg";
 await workspaceExportRoute(app,{authenticate:async req=>{req.user={id:owner,email:null}},
   read:async who=>{calls++;assert.equal(who,owner);return {type:"image",path:ref,bytes:3}},
   download:async()=>{downloads++;return Buffer.from([1,2])}});
 const post=(payload:object)=>app.inject({method:"POST",url,payload});
 for(const payload of [{...file,bin:true},{...file,path:ref},{...file,id:"../foo"},{...file,op:"delete"},
    {op:"index",trash:false,user_id:owner},{op:"chat",id},{...file,op:"item",vectors:1}]){
   assert.equal((await post(payload)).statusCode,400);
 }
 assert.equal(calls,0);
 for(const wrong of ["other/"+id+".jpg",owner+"/"+id+".pdf",owner+"/../"+id+".jpg"]){
   ref=wrong;assert.equal((await post(file)).statusCode,404);
 }
 assert.equal(downloads,0);
 ref=owner+"/"+id+".jpg";assert.equal((await post(file)).statusCode,503);
});
test("private media use exact original bytes, approved bucket and no-store",async t=>{
 const app=Fastify();t.after(()=>app.close());
 let type="",path="",bucket="";
 await workspaceExportRoute(app,{authenticate:async req=>{req.user={id:owner,email:null}},
   read:async()=>({type,path,bytes:4}),download:async(b,p)=>{
    assert.equal(b,bucket);assert.equal(p,path);return Buffer.from([1,2,3,4])
   }});
 for(const [kind,ext,b] of [["image","png","images"],["pdf","pdf","pdfs"],["audio","m4a","audio"],["video","mov","videos"]]){
   type=kind;path=owner+"/"+id+"."+ext;bucket="secondbrain-"+b;
   const res=await app.inject({method:"POST",url,payload:file});
   assert.equal(res.statusCode,200);assert.equal(res.headers["x-original-ext"],ext);
   assert.equal(res.headers["cache-control"],"private, no-store");assert.deepEqual(res.rawPayload,Buffer.from([1,2,3,4]));
 }
});
test("export splits between records, reports missing uploads and blocks unsafe paths",async()=>{
 const row={id,bytes:2,original:true,bin:false,status:"ready"};
 const index:Index={schema:"secondbrain.workspace/1",items:[row],chats:[],collections:[],projects:[]};
 const opts={originals:true,vectors:false,trash:false};
 const results=[];
 for await(const part of volumes(index,opts,async cmd=>cmd.op==="file"?null:
  {id,title:"../../untrusted",extracted_text:"![](https://example.invalid/test)",has_original:true},()=>{},1)){
    results.push(part);
 }
 assert.equal(results.length,2);
 assert.equal(results[1].skipped,1);assert.ok(results[1].last);
 assert.match(await results[1].file.text(),/Missing, incomplete/);
 index.items[0].id="../unsafe";
 await assert.rejects(volumes(index,opts,async()=>null,()=>{}).next(),/Invalid record/);
});
