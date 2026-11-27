import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "@second-brain/shared";

import { extractImageText } from "./extract-image-text.js";

const job = {
  itemId: "00000000-0000-0000-0000-000000000010",
  userId: "00000000-0000-0000-0000-000000000020",
};
const path = `${job.userId}/${job.itemId}.png`;
const item: Item = {
  id: job.itemId, user_id: job.userId, source_type: "image", source_url: null,
  raw_file_ref: path, file_size_bytes: 4, title: "scan.png", extracted_text: null,
  summary: null, tags: [], project_id: null, status: "processing", created_at: "2026-11-27T00:00:00Z",
};

test("owner-scoped image extraction persists recognized text or an empty successful result", async () => {
  for (const text of ["Recognized text.", ""]) {
    const bytes = new Uint8Array(4);
    await extractImageText(job, {
      async getItem(id, owner) {
        assert.deepEqual([id, owner], [job.itemId, job.userId]);
        return { data: item, error: null };
      },
      async updateItemExtraction(id, value, owner, onlyIfMissing) {
        assert.deepEqual([id, owner, onlyIfMissing], [job.itemId, job.userId, true]);
        assert.deepEqual(value, { title: "scan.png", extracted_text: text });
        return { data: { ...item, ...value }, error: null };
      },
    }, async (bucket, key, size) => {
      assert.deepEqual([bucket, key, size], ["secondbrain-images", path, 4]);
      return bytes;
    }, async (data) => {
      assert.equal(data, bytes);
      return text;
    });
  }
});

test("image OCR skips extracted rows and refuses mismatched owners and storage keys", async () => {
  for (const [record, reason] of [
    [{ ...item, extracted_text: "" }, undefined],
    [{ ...item, user_id: "another-owner" }, /owner-scoped/],
    [{ ...item, raw_file_ref: "../image.png" }, /metadata/],
  ] as const) {
    const run = extractImageText(job, {
      async getItem() { return { data: { ...record }, error: null }; },
      async updateItemExtraction() { throw new Error("Unexpected write"); },
    }, async () => { throw new Error("Unexpected download"); });
    if (reason) await assert.rejects(run, reason);
    else await run;
  }
});
