import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "@second-brain/shared";

import { extractAudioText } from "./extract-audio-text.js";

const job = { itemId: "item-id", userId: "owner-id" };
const path = "owner-id/item-id.wav";
const item: Item = {
  id: job.itemId, user_id: job.userId, source_type: "audio", source_url: null,
  raw_file_ref: path, file_size_bytes: 46, title: "sample.wav", extracted_text: null,
  summary: null, tags: [], project_id: null, status: "processing", created_at: "2026-11-27T00:00:00Z",
};

test("audio extraction saves owner-scoped text once and skips it on retry", async () => {
  const bytes = new Uint8Array(46);
  let row = { ...item };
  let downloads = 0;
  const repo = {
    async getItem(id: string, owner: string) {
      assert.deepEqual([id, owner], [job.itemId, job.userId]);
      return { data: row, error: null };
    },
    async updateItemExtraction(id: string, value: { title: string | null; extracted_text: string }, owner?: string, onlyIfMissing?: boolean) {
      assert.deepEqual([id, owner, onlyIfMissing], [job.itemId, job.userId, true]);
      row = { ...row, ...value };
      return { data: row, error: null };
    },
  };
  const download = async (...args: unknown[]) => {
    assert.deepEqual(args, ["secondbrain-audio", row.raw_file_ref, bytes.length, "Audio"]);
    downloads++;
    return bytes;
  };
  const transcribe = async (data: Uint8Array, format?: "wav" | "m4a") => {
    assert.equal(data, bytes);
    assert.equal(format, row.raw_file_ref?.endsWith(".m4a") ? "m4a" : "wav");
    return "The blue notebook is on the kitchen table.";
  };
  await extractAudioText(job, repo, download, transcribe);
  await extractAudioText(job, repo, download, transcribe);
  assert.equal(row.extracted_text, "The blue notebook is on the kitchen table.");
  assert.equal(downloads, 1);

  row = { ...item, user_id: "different-owner" };
  await assert.rejects(extractAudioText(job, repo, download, transcribe), /owner-scoped/);
  row = { ...item, raw_file_ref: "another-owner/item-id.wav" };
  await assert.rejects(extractAudioText(job, repo, download, transcribe), /metadata/);
  row = { ...item, file_size_bytes: null };
  await extractAudioText(job, repo, download, transcribe);
  assert.equal(downloads, 1);

  row = { ...item, raw_file_ref: "owner-id/item-id.m4a", title: "memo.m4a" };
  await extractAudioText(job, repo, download, transcribe);
  assert.equal(row.extracted_text, "The blue notebook is on the kitchen table.");
  assert.equal(downloads, 2);
});

test("video extraction binds the owner, writes cues with search text and skips repeated work", async () => {
  let row: Item = { ...item, source_type: "video", raw_file_ref: "owner-id/item-id.mov" };
  const repo = {
    async getItem() { return { data: row, error: null }; },
    async updateItemExtraction(id: string, update: Partial<Item>, user: string, once?: boolean) {
      assert.deepEqual([id, user, once], [job.itemId, job.userId, true]);
      row = { ...row, ...update };
      return { data: row, error: null };
    },
  };
  let reads = 0;
  const run = () => extractAudioText(job, repo, async (...args) => {
    assert.deepEqual(args, ["secondbrain-videos", "owner-id/item-id.mov", 46, "Video"]);
    reads++;
    return new Uint8Array(46);
  }, undefined, async () => ({ extracted_text: "Welcome", video_cues: [{ start: 0, end: 1, text: "Welcome" }] }));
  await run();
  await run();
  assert.equal(row.video_cues?.[0]?.text, row.extracted_text);
  row = { ...row, extracted_text: null, raw_file_ref: "other/item-id.mov" };
  await assert.rejects(run(), /metadata/);
  row = { ...row, raw_file_ref: "owner-id/item-id.mov", file_size_bytes: 16777217 };
  await assert.rejects(run(), /metadata/);
  assert.equal(reads, 1);
});
