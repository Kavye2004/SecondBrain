import {test} from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {buildServer} from "../index.js";
import {duplicateRoute} from "./duplicates.js";

test("duplicate review isolates the authenticated owner and only accepts bound pair decisions",async t=>{
 const app=Fastify(),prod=buildServer(),owner=crypto.randomUUID();
 t.after(async()=>{await app.close();await prod.close()});
 const [a,b]=[crypto.randomUUID(),crypto.randomUUID()].sort() as [string,string];
 const list={op:"list",filter:"exact",offset:0},keep={op:"keep",a,b,stamp:"e".repeat(32)};
 const url="/items/duplicates";
 assert.equal((await prod.inject({method:"POST",url,payload:list})).statusCode,401);
 let calls=0;
 await duplicateRoute(app,{authenticate:async req=>{req.user={id:owner,email:null}},run:async(user,c)=>{
   calls++;assert.equal(user,owner);
   if(c.op==="move")throw Error("SB410");
   if(c.op==="reopen")throw Error("private message");
   return {ok:true};
 }});
 const send=(payload:object)=>app.inject({method:"POST",url,payload});
 for(const cmd of [{...list,offset:-1},{...list,filter:"deleted"},{...list,user_id:owner},{...keep,stamp:""},
  {...keep,a:b,b:a},{...keep,a:b},{...keep,op:"purge"},{...keep,id:a},{...keep,op:"move",id:owner}]){
   assert.equal((await send(cmd)).statusCode,400);
 }
 assert.equal(calls,0);
 assert.equal((await send(list)).headers["cache-control"],"private, no-store");
 assert.equal((await send(keep)).statusCode,200);
 assert.equal((await send({...keep,op:"move",id:a})).statusCode,409);
 assert.deepEqual((await send({...keep,op:"reopen"})).json(),{error:"UNAVAILABLE"});
 assert.equal(calls,4);
});
