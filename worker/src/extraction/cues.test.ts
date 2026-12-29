import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCues } from "./local-transcription.js";

test("time offsets support multilingual, multiline and CRLF subtitles", () => {
  const srt = "1\r\n00:00:02,030 --> 00:00:04,200\r\n नमस्ते\r\nworld\r\n\r\n2\r\n00:01:10,500 --> 00:01:12,100\r\nAgain";
  assert.deepEqual(parseCues(srt), [{ start: 2.03, end: 4.2, text: "नमस्ते world" },
    { start: 70.5, end: 72.1, text: "Again" }]);
  assert.throws(() => parseCues(srt.replace("04,200", "01,200")));
  assert.throws(() => parseCues(""));
  assert.throws(() => parseCues(srt.replace("01:10", "02:10")));
});
