import { test } from "node:test";
import assert from "node:assert/strict";
import { splitPassages,encodePassages } from "./passages.js";

test("short texts reuse existing vectors and very large sources fail explicitly",()=>{
  assert.deepEqual(splitPassages("a".repeat(1200)),[]);
  assert.throws(()=>splitPassages("a".repeat(320000)),/256/);
});

test("offsets match PostgreSQL Unicode substr and cover the tail with overlap",()=>{
  for (const body of ["a".repeat(1199)+"🪴"+"b".repeat(6700), "किताब 🌈. ".repeat(800), "文".repeat(1201)]) {
    const chars=Array.from(body), parts=splitPassages(body);
    let end=0;
    for(const p of parts) {
      assert.equal(chars.slice(p.pos,p.pos+p.size).join(""),p.body);
      assert.ok(p.pos<=end && p.body.length<=1200 && !/[\uD800-\uDFFF]/u.test(p.body));
      assert.ok(p.pos+p.size>end);
      end=p.pos+p.size;
    }
    assert.equal(end,chars.length);
  }
});

test("only offsets and embeddings are written, and failed encoding cannot publish partial output",async()=>{
  const rows=splitPassages("z".repeat(1500));
  const result=await encodePassages(rows,async (_,purpose)=>{assert.equal(purpose,"document");return [1,0];});
  assert.equal(result.length,2);
  assert.deepEqual(Object.keys(result[0]),["pos","size","embedding"]);
  let called=0;
  await assert.rejects(encodePassages(rows,async()=>{if(++called===2) throw Error("offline");return [1,0];}),/offline/);
});
