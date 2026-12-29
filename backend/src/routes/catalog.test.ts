import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { catalogRoutes } from "./catalog.js";
import { buildServer } from "../index.js";

const id="12345678-1234-4234-8234-123456789012";

test("catalog, details and literal body search require authentication", async t=>{
  const app=buildServer();
  t.after(()=>app.close());
  for(const url of ["/items/catalog","/items/"+id+"/content","/items/matches"]) {
    const result=url.endsWith("matches") ? await app.inject({url,method:"POST",payload:{query:"Hi"}}) : await app.inject({url});
    assert.equal(result.statusCode,401);
  }
});

test("catalog pages keep verified owner, matches omit bodies and denied reads stay private",async t=>{
  const app=Fastify({ajv:{customOptions:{removeAdditional:false}}});
  t.after(()=>app.close());
  const pages:number[]=[];
  let owner="reader";
  catalogRoutes(app,async req=>{req.user={id:owner,email:null};},{
    async page(user,offset,query){
      assert.equal(user,owner);
      if(query!==undefined){
        assert.equal(query,"_100%");return [{id,extra:"hidden"}];
      }
      pages.push(offset);
      return Array.from({length:offset?4:200},(_,i)=>({id:String(offset+i)}));
    },
    async read(user,key){return user==="reader"&&key===id?{id,extracted_text:"sample",summary:null,video_cues:null}:null;}
  });
  const catalog=await app.inject({url:"/items/catalog"});
  assert.deepEqual(pages,[0,200]);
  assert.equal(catalog.json().length,204);
  assert.match(catalog.headers["cache-control"] as string,/no-store/);
  assert.deepEqual((await app.inject({url:"/items/matches",method:"POST",payload:{query:"_100%"}})).json(),[id]);
  for(const payload of [{query:"x",owner:"other"},{query:""},{query:"a".repeat(1001)}]){
    assert.equal((await app.inject({url:"/items/matches",method:"POST",payload})).statusCode,400);
  }
  const url="/items/"+id+"/content";
  assert.equal((await app.inject({url})).json().extracted_text,"sample");
  owner="someone-else";
  assert.equal((await app.inject({url})).statusCode,404);
  assert.equal((await app.inject({url:"/items/bad/content"})).statusCode,400);
});
