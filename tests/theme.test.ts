import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { themeBoot, themeKey, themeName, themes } from "../frontend/app/theme";

function firstPaint(read:(key:string)=>unknown) {
  const dataset = {theme:"light"};
  runInNewContext(themeBoot, {document:{documentElement:{dataset}},localStorage:{getItem:read}});
  return dataset.theme;
}

test("each theme is restored before hydration using just the public preference", () => {
  for (const name of themes) {
    const reads:string[] = [];
    assert.equal(firstPaint(key => { reads.push(key); return name; }),name);
    assert.deepEqual(reads,[themeKey]);
    assert.equal(themeName(name),name);
  }
});
test("malformed, missing and unknown values fall back to Light", () => {
  for (const value of [undefined,null,"","unknown","__proto__","EMBER","<script>",123]) {
    assert.equal(themeName(value),"light");
    assert.equal(firstPaint(()=>value),"light");
  }
});
test("storage denial leaves a usable default", () => {
  assert.equal(firstPaint(()=>{ throw new Error("blocked"); }),"light");
});
test("only light and dark appear and old dark preferences migrate",()=>{
  assert.deepEqual(themes,["light","dark"]);
  for(const old of ["dusk","aurora","ember"]) {
    assert.equal(themeName(old),"dark");
    assert.equal(firstPaint(()=>old),"dark");
  }
});
