import test from "node:test";
import assert from "node:assert/strict";
import {columns,parseSizes} from "../frontend/app/pane-math";

test("restores only supported dimensions and ignores malformed state",()=>{
  assert.deepEqual(parseSizes("bad"),{});
  assert.deepEqual(parseSizes('{"rail":244,"files":0,"links":"400","map":452,"private":"x"}'),{rail:244,map:452});
});
test("all desktop breakpoints preserve reader space even with maximum preferences",()=>{
  for(let w=761;w<=2540;w++)for(const collapsed of [true,false]) {
    const s=columns(w,collapsed,{rail:326,files:570,links:500});
    assert.equal(s.rail+s.files+s.reader+s.links,w);
    assert.ok(s.reader>=346);
    for(const key of ["rail","files","links"] as const)assert.ok(s[key]>=s.min[key]&&s[key]<=s.max[key]);
  }
});
test("tablet and mobile layouts drop inactive widths without erasing desktop choices",()=>{
  const p={files:365,rail:263,links:320};
  assert.equal(columns(390,false,p).reader,390);
  assert.equal(columns(844,false,p).reader,479);
  assert.equal(columns(1280,true,p).rail,68);
  assert.equal(columns(1600,false,p).reader,652);
});
