import test from "node:test";
import assert from "node:assert/strict";
import {columns,parseSizes} from "../frontend/app/pane-math";

test("restores only supported dimensions and ignores malformed state",()=>{
  assert.deepEqual(parseSizes("bad"),{});
  assert.deepEqual(parseSizes('{"rail":244,"files":0,"links":"400","map":452,"private":"x"}'),{rail:244,map:452});
});
test("all desktop breakpoints preserve reader space even with maximum preferences",()=>{
  for(let w=761;w<=2540;w++)for(const collapsed of [true,false]) {
    const s=columns(w,collapsed,{rail:326,links:500});
    assert.equal(s.rail+s.reader+s.links,w);
    assert.ok(s.reader>=346);
    for(const key of ["rail","links"] as const)assert.ok(s[key]>=s.min[key]&&s[key]<=s.max[key]);
  }
});
test("tablet and mobile layouts drop inactive widths without erasing desktop choices",()=>{
  const p={files:365,rail:263,links:320};
  assert.equal(columns(390,false,p).reader,390);
  assert.equal(columns(844,false,p).reader,844);
  assert.equal(columns(1280,true,p).rail,68);
  assert.equal(columns(1600,false,p).reader,1016);
});

test("closing Connections returns space to the reader and preserves chosen widths",()=>{
  const prefs={rail:215,links:333};
  const before=columns(1512,false,prefs);
  const hidden=columns(1512,false,prefs,1512,false);
  assert.equal(hidden.links,0);
  assert.equal(hidden.reader,before.reader+333);
  assert.deepEqual(columns(1512,false,prefs),before);
});

test("a single wider sidebar replaces legacy Files preferences",()=>{
  assert.equal(columns(1440,false,parseSizes('{"files":510}')).rail,331);
  assert.equal(columns(1440,false,{rail:360}).rail,360);
  assert.equal(columns(1120,false,{}).rail,300);
  assert.equal(columns(1920,false,{}).rail,368);
});
