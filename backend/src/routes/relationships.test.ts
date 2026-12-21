import assert from "node:assert/strict";
import {test} from "node:test";
import Fastify from "fastify";
import {buildServer} from "../index.js";
import {relationshipsRoute} from "./relationships.js";

const url="/chat/sessions/graph/related";
const a="aaaaaaaa-1111-2222-3333-444444444444";
const b="bbbbbbbb-1111-2222-3333-444444444444";
const edge={a,b,score:.81,same:false};

test("relations use verified owner, reject overrides and return only graph fields",async t=>{
  const real=buildServer();
  const app=Fastify({ajv:{customOptions:{removeAdditional:false}}});
  t.after(async()=>{await real.close();await app.close();});
  assert.equal((await real.inject(url)).statusCode,401);
  const owners:string[]=[];
  await relationshipsRoute(app,{
    authenticate:async req=>{req.user={id:"owner",email:null};},
    enabled:()=>true,
    load:async owner=>{
      owners.push(owner);
      return {indexed:2,limited:false,links:[{...edge,text:"private"}],vector:[0,1]};
    }
  });
  assert.equal((await app.inject(url+"?owner=other")).statusCode,400);
  const reply=await app.inject(url);
  assert.deepEqual(owners,["owner"]);
  assert.equal(reply.headers["cache-control"],"no-store");
  assert.deepEqual(reply.json(),{indexed:2,limited:false,links:[edge]});
});

test("disabled search avoids the DB and malformed or failed lookups stay private",async t=>{
  const app=Fastify();
  t.after(()=>app.close());
  let on=false,calls=0;
  await relationshipsRoute(app,{
    authenticate:async req=>{req.user={id:"owner",email:null};},enabled:()=>on,
    load:async()=>{
      if (++calls===1) throw new Error("private schema");
      return {indexed:2,limited:false,links:[{...edge,b:a}]};
    }
  });
  assert.equal((await app.inject(url)).statusCode,503);
  assert.equal(calls,0);
  on=true;
  for(let i=0;i<2;i++){
    const reply=await app.inject(url);
    assert.equal(reply.statusCode,503);
    assert.ok(!reply.body.includes("private"));
  }
});
