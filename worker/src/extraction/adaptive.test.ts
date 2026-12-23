import { test } from "node:test";
import assert from "node:assert/strict";
import { adaptive, activity } from "./adaptive.js";
import { pcmWaveHeader } from "./normalize-m4a.js";

function fixture(count: number) {
  const pcm = Buffer.alloc(count * 32000);
  for (let i = 0; i < count; i++) pcm.fill(7, i * 32000 + 6400, i * 32000 + 19200);
  return Buffer.concat([pcmWaveHeader(pcm.length), pcm]);
}
test("pauses keep original timestamps and overlap only in quiet regions", async () => {
  const wave = fixture(4);
  const sizes: number[] = [];
  const result = await adaptive(wave, async b => {
    sizes.push((b.length - 44) / 32);
    return sizes.length === 1 ? "a\nb\nc" : "d";
  });
  assert.deepEqual(sizes, [3060, 1260]);
  assert.match(result!.srt, /00:00:03,200 --> 00:00:03,600\nd/);
  assert.equal(result!.text, "a\nb\nc\nd");
});
test("only suspect groups get a second pass, original hypothesis stays available", async () => {
  const queue = ["one\ntwo\nthree", "same!\nsame", "four", "five"];
  const result = await adaptive(fixture(5), async () => queue.shift()!);
  assert.equal(queue.length, 0);
  assert.equal(result!.text, "one\ntwo\nthree\nfour\nfive");
  assert.match(result!.review, /same!/);
});
test("missing lines trigger a retry, genuine repetitions are retained", async () => {
  const queue = ["first", "yes", "yes"];
  const result = await adaptive(fixture(2), async () => queue.shift()!);
  assert.equal(result!.text, "yes\nyes");
  assert.match(result!.review, /repeated speech/);
});
test("empty interval fails explicitly, incomplete retries keep first pass", async () => {
  await assert.rejects(adaptive(fixture(2), async () => ""), /empty interval/);
  const queue = ["first", "alternative", ""];
  const result = await adaptive(fixture(2), async () => queue.shift()!);
  assert.equal(result!.text, "first");
  assert.match(result!.review, /alternative/);
});
test("retry budget and dense input fallback are bounded", async () => {
  let calls = 0;
  const decode = async () => { calls++; return "single"; };
  assert.equal(await adaptive(fixture(1), decode), null);
  assert.equal(await adaptive(fixture(52), decode), null);
  assert.equal(calls, 0);
  await adaptive(fixture(18), decode);
  assert.equal(calls, 18);
  assert.deepEqual(activity(Buffer.alloc(32000)), []);
});

test("a multi-pause numeric cue survives as a single timed range", async () => {
  let calls = 0;
  const result = await adaptive(fixture(3), async () => {
    calls++;
    return "१२ boxes and 7 labels\nNext question?";
  });
  assert.equal(calls, 1);
  assert.equal(result!.text, "१२ boxes and 7 labels Next question?");
  assert.match(result!.srt, /00:00:00,200 --> 00:00:02,600/);
});
test("retry cannot replace a useful first pass with a phrase loop", async () => {
  const queue = ["घर पर पानी और खाना", "आज का दिन। आज का दिन, आज का दिन", "खाना"];
  const result = await adaptive(fixture(2), async () => queue.shift()!);
  assert.equal(result!.text, "घर पर पानी और खाना");
  assert.match(result!.review, /Suspect retry/);
});
test("a loop inside a first-pass line triggers a retry even at matching counts", async () => {
  const queue = ["hello world hello world hello world\nbye", "hello", "bye"];
  const result = await adaptive(fixture(2), async () => queue.shift()!);
  assert.equal(result!.text, "hello\nbye");
});
test("both passes looping must not produce a trusted transcript", async () => {
  await assert.rejects(adaptive(fixture(2), async () => "ab cd ab cd ab cd"), /No reliable pass/);
});
test("an incomplete retry cannot restore a looping line", async () => {
  const queue = ["read it read it read it", "", "end"];
  await assert.rejects(adaptive(fixture(2), async () => queue.shift()!), /phrase loop/);
});
