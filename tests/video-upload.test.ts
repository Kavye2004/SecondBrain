import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectFile, acceptedFiles, megabyte } from "../frontend/app/file-types";

test("MP4 and MOV limits are independent of audio and PDF limits", () => {
  const file = (name: string, type: string, size = 1) => inspectFile({ name, type, size } as File);
  assert.match(acceptedFiles, /\.mp4,\.mov/);
  assert.equal(file("sample.mp4", "video/mp4", 16 * megabyte).kind, "video");
  assert.equal(file("clip.MOV", "").mime, "video/quicktime");
  assert.equal(file("clip.MOV", "video/quicktime", 16 * megabyte + 1).status, 413);
  assert.equal(file("clip.mp4", "audio/mp4").status, 415);
  assert.equal(file("clip.m4a", "audio/mp4", megabyte + 1).status, 413);
  assert.equal(file("book.pdf", "application/pdf", 6 * megabyte + 1).status, 413);
});
