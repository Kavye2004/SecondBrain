import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "@second-brain/shared";

import type { PdfCaptureRepository, PdfStorage } from "../db/pdf-upload.js";
import type { ItemProcessingQueue } from "../queue/item-processing.js";
import { capturePdf } from "./pdf-upload.js";

const userId = "dc503547-3e23-456f-85a0-64fda88c0c5e";
const upload = { filename: "Sample.pdf", bytes: Buffer.from("%PDF-1.7\n%%EOF\n") };

function dependencies() {
  const steps: string[] = [];
  let id: string;
  const repo: PdfCaptureRepository = {
    async reserve(itemId, owner, name, size) {
      steps.push("reserve");
      assert.match(itemId, /^[0-9a-f-]{36}$/);
      assert.equal(owner, userId);
      assert.equal(name, upload.filename);
      assert.equal(size, upload.bytes.length);
      id = itemId;
    },
    async confirmUpload(itemId, owner, path) {
      steps.push("confirm");
      assert.equal(itemId, id);
      assert.equal(owner, userId);
      assert.equal(path, `${userId}/${id}.pdf`);
      const data: Item = {
        id, user_id: owner, title: upload.filename, source_type: "pdf", source_url: null,
        raw_file_ref: path, file_size_bytes: upload.bytes.length, extracted_text: null,
        summary: null, tags: [], project_id: null, status: "processing", created_at: new Date().toISOString(),
      };
      return { data, error: null };
    },
    async markUploadFailed(itemId, owner) {
      steps.push("mark failed");
      assert.equal(itemId, id);
      assert.equal(owner, userId);
    },
  };
  const storage: PdfStorage = {
    async upload(path, bytes) {
      steps.push("upload");
      assert.equal(path, `${userId}/${id}.pdf`);
      assert.deepEqual(bytes, upload.bytes);
    },
    async remove(path) {
      steps.push("remove");
      assert.equal(path, `${userId}/${id}.pdf`);
    },
  };
  const queue: ItemProcessingQueue = {
    async enqueueProcessItem(data, jobId) {
      steps.push("enqueue");
      assert.deepEqual(data, { itemId: id, userId });
      assert.equal(jobId, `pdf-${id}`);
      return { ok: true };
    },
  };
  return { steps, repo, storage, queue };
}

test("reserves its owner and metadata, uploads, confirms the reference, then enqueues", async () => {
  const { steps, repo, storage, queue } = dependencies();
  const result = await capturePdf(upload, userId, repo, storage, queue);
  assert.equal(result.ok, true);
  assert.deepEqual(steps, ["reserve", "upload", "confirm", "enqueue"]);
});

test("an unacknowledged reservation cannot write to storage or the queue", async () => {
  const { steps, repo, storage, queue } = dependencies();
  repo.reserve = async () => { throw new Error("reply lost"); };
  const result = await capturePdf(upload, userId, repo, storage, queue);
  assert.equal(!result.ok && result.stage, "database");
  assert.deepEqual(steps, []);
});

test("a storage error marks the reservation failed before attempting cleanup", async () => {
  const { steps, repo, storage, queue } = dependencies();
  storage.upload = async () => { throw new Error("upload failed"); };
  storage.remove = async () => { steps.push("remove"); throw new Error("remove failed"); };
  const result = await capturePdf(upload, userId, repo, storage, queue);
  assert.equal(!result.ok && result.stage, "storage");
  assert.deepEqual(!result.ok && result.diagnostics, ["upload failed", "Storage cleanup: remove failed"]);
  assert.deepEqual(steps, ["reserve", "mark failed", "remove"]);
});

test("an ambiguous reference write preserves the object and avoids enqueueing", async () => {
  const { steps, repo, storage, queue } = dependencies();
  repo.confirmUpload = async () => ({ data: null, error: "database reply lost" });
  const result = await capturePdf(upload, userId, repo, storage, queue);
  assert.equal(!result.ok && result.stage, "database");
  assert.deepEqual(steps, ["reserve", "upload"]);
});

test("a queue error preserves the confirmed upload and reports uncertainty", async () => {
  const { steps, repo, storage, queue } = dependencies();
  queue.enqueueProcessItem = async () => ({ ok: false, error: "redis timeout" });
  const result = await capturePdf(upload, userId, repo, storage, queue);
  assert.equal(result.ok && result.enqueueError, "redis timeout");
  assert.deepEqual(steps, ["reserve", "upload", "confirm"]);
});

test("unconfirmed failed-state transition preserves the recoverable object", async () => {
  const { steps, repo, storage, queue } = dependencies();
  storage.upload = async () => { throw new Error("upload acknowledgement lost"); };
  repo.markUploadFailed = async () => { throw new Error("status acknowledgement lost"); };
  const result = await capturePdf(upload, userId, repo, storage, queue);
  assert.equal(!result.ok && result.stage, "storage");
  assert.deepEqual(steps, ["reserve"]);
});
