import assert from "node:assert/strict";
import {test} from "node:test";
import Fastify from "fastify";
import {buildServer} from "../index.js";
import {deleteItemRoute,executeTrash,TrashError} from "./delete-item.js";

const owner=crypto.randomUUID(),id=crypto.randomUUID(),ticket=crypto.randomUUID();
const path=owner+"/"+id+".pdf",url="/items/trash";
const purge={op:"purge" as const,id,ticket};
const stored={source_type:"pdf",status:"ready",raw_file_ref:path,file_size_bytes:18};
test("Trash requires authentication and rejects client-specified owners, storage keys and internal commands",async t=>{
 const prod=buildServer(),app=Fastify();
 t.after(async()=>{await app.close();await prod.close()});
 const payload={op:"list",offset:0,q:""};
 assert.equal((await prod.inject({method:"POST",url,payload})).statusCode,401);
 let calls=0;
 await deleteItemRoute(app,{authenticate:async req=>{req.user={id:owner,email:null}},
   execute:async(user,c)=>{
     assert.equal(user,owner);calls++;
     if(c.op==="list")return {rows:[],total:0};
     if(c.op==="move")throw new TrashError("PROCESSING");
     throw Error("do not disclose");
   }});
 const send=(body:object)=>app.inject({method:"POST",url,payload:body});
 for(const cmd of [{...payload,user_id:owner},{...payload,offset:-1},{...payload,q:"x".repeat(121)},
   {...purge,raw_file_ref:path},{op:"purge",id},{...purge,op:"claim"},{...purge,op:"finish"},{...purge,op:"inspect"},
   {op:"move",id:"broken"}])assert.equal((await send(cmd)).statusCode,400);
 assert.equal(calls,0);
 const result=await send(payload);
 assert.equal(result.statusCode,200);assert.equal(result.headers["cache-control"],"private, no-store");
 assert.equal((await send({op:"move",id})).statusCode,409);
 assert.deepEqual((await send(purge)).json(),{error:{code:"UNAVAILABLE"}});
});
test("Moving and restoring never unlink an upload. Purge verifies and claims it before storage and finishes last",async()=>{
 const events:string[]=[];
 const rpc=async(user:string,cmd:object)=>{
   const c=cmd as typeof purge;
   assert.equal(user,owner);assert.equal(c.id,id);events.push(c.op);
   return String(c.op)==="inspect"?stored:{id,ticket};
 };
 const unlink=async(bucket:string,object:string)=>{
   assert.equal(bucket,"secondbrain-pdfs");assert.equal(object,path);events.push("unlink");
 };
 await executeTrash(owner,{op:"move",id},{rpc,unlink});
 await executeTrash(owner,{op:"restore",id,ticket},{rpc,unlink});
 assert.deepEqual(events.splice(0),["move","restore"]);
 await executeTrash(owner,purge,{rpc,unlink});
 assert.deepEqual(events,["inspect","claim","unlink","finish"]);
});
test("Storage failure is retryable. Unsafe paths and lost claims cannot reach storage",async()=>{
 for(const condition of ["unsafe","race","offline"]){
   const events:string[]=[];
   const rpc=async(_:string,cmd:object)=>{
     const op=(cmd as {op:string}).op;events.push(op);
     if(op==="inspect")return {...stored,raw_file_ref:condition==="unsafe"?"wrong/"+id+".pdf":path};
     if(op==="claim"&&condition==="race")throw new TrashError("STALE");
     return {id};
   };
   await assert.rejects(executeTrash(owner,purge,{rpc,unlink:async()=>{events.push("unlink");throw Error("offline")}}));
   assert.deepEqual(events,condition==="unsafe"?["inspect"]:condition==="race"?["inspect","claim"]:["inspect","claim","unlink"]);
 }
});
