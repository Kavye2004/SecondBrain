import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "@second-brain/shared";

import { extractPdfText } from "./extract-pdf-text.js";

const job = {
  itemId: "00000000-0000-0000-0000-000000000010",
  userId: "00000000-0000-0000-0000-000000000020",
};
const path = `${job.userId}/${job.itemId}.pdf`;
const pdf: Item = {
  id: job.itemId,
  user_id: job.userId,
  source_type: "pdf",
  source_url: null,
  raw_file_ref: path,
  title: "sample.pdf",
  file_size_bytes: 4,
  extracted_text: null,
  summary: null,
  tags: [],
  project_id: null,
  created_at: "2026-11-27T00:00:00Z",
  status: "processing",
};

function fixture(item: Item) {
  const calls: string[] = [];
  const bytes = new Uint8Array(4);
  const repo = {
    async getItem(itemId: string, userId: string) {
      assert.equal(itemId, job.itemId);
      assert.equal(userId, job.userId);
      return { data: item, error: null };
    },
    async updateItemExtraction(itemId: string, data: { title: string | null; extracted_text: string }, userId: string, onlyIfTextMissing?: boolean) {
      assert.equal(onlyIfTextMissing, true);
      assert.equal(itemId, job.itemId);
      assert.equal(userId, job.userId);
      assert.deepEqual(data, { title: "sample.pdf", extracted_text: "PDF text" });
      calls.push("save");
      return { data: item, error: null };
    },
  };
  const download = async (requestedPath: string, size: number) => {
    assert.equal(requestedPath, path);
    assert.equal(size, 4);
    calls.push("download");
    return bytes;
  };
  const parse = async (input: Uint8Array) => {
    assert.equal(input, bytes);
    calls.push("parse");
    return "PDF text";
  };
  return { calls, repo, download, parse };
}

test("downloads and stores text using the verified owner and keeps the original filename", async () => {
  const { calls, repo, download, parse } = fixture(pdf);
  await extractPdfText(job, repo, download, parse);
  assert.deepEqual(calls, ["download", "parse", "save"]);
});

test("skips non-PDF items and PDFs with previously saved text", async () => {
  for (const item of [{ ...pdf, source_type: "text" } as const, { ...pdf, extracted_text: "Existing" }]) {
    const { calls, repo, download, parse } = fixture(item);
    await extractPdfText(job, repo, download, parse);
    assert.deepEqual(calls, []);
  }
});

test("rejects mismatched owners, unsafe paths, and missing size before downloading", async () => {
  for (const change of [
    { user_id: "another-owner" },
    { raw_file_ref: "../unexpected.pdf" },
    { file_size_bytes: null },
  ]) {
    const { calls, repo, download, parse } = fixture({ ...pdf, ...change });
    await assert.rejects(extractPdfText(job, repo, download, parse), /owner-scoped|metadata/);
    assert.deepEqual(calls, []);
  }
});

test("a parser error leaves the uploaded PDF and extracted text untouched", async () => {
  const { calls, repo, download } = fixture(pdf);
  await assert.rejects(extractPdfText(job, repo, download, async () => {
    throw new Error("PDF has no extractable text.");
  }), /no extractable text/);
  assert.deepEqual(calls, ["download"]);
});


test("treats a concurrent successful extraction as a no-op", async () => {
  const { download, parse } = fixture(pdf);
  let reads = 0;
  const guardedRepo = {
    async getItem() {
      return { data: ++reads === 1 ? pdf : { ...pdf, extracted_text: "Already saved" }, error: null };
    },
    async updateItemExtraction() {
      return { data: null, error: null };
    },
  };
  await extractPdfText(job, guardedRepo, download, parse);
  assert.equal(reads, 2);
});
