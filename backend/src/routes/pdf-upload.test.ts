import assert from "node:assert/strict";
import { test } from "node:test";
import { request } from "node:http";
import Fastify from "fastify";

import { buildServer } from "../index.js";
import { createAuthPreHandler } from "../plugins/auth.js";
import { pdfUploadRoute } from "./pdf-upload.js";
import type { PdfUpload } from "../services/pdf-upload.js";

const userId = "9c7e8635-173f-4523-bb85-81f658bef0c6";
const filename = "Notes.PDF";
const bytes = Buffer.from("%PDF-1.7\r\n%%EOF\n");
const boundary = "secondbrain-test";
const headers = { "content-type": `multipart/form-data; boundary=${boundary}` };

function filePart(content = bytes, name = filename, mime = "application/pdf", field = "file") {
  return Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${name}"\r\nContent-Type: ${mime}\r\n\r\n`),
    content,
    Buffer.from("\r\n"),
  ]);
}
const end = Buffer.from(`--${boundary}--\r\n`);

test("PDF upload authenticates before parsing at the production entry point", async (t) => {
  const app = buildServer();
  t.after(() => app.close());
  const response = await app.inject({
    method: "POST",
    url: "/items/pdf",
    headers,
    payload: "malformed",
  });
  assert.equal(response.statusCode, 401);
  assert.equal(response.json().error.code, "UNAUTHORIZED");
});

test("PDF route accepts a single validated file and exposes uncertain queue delivery", async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  const captured: Array<{ filename: string; bytes: Buffer; owner: string }> = [];
  app.register(pdfUploadRoute, {
    authenticate: createAuthPreHandler(async () => ({ ok: true, user: { id: userId, email: null } })),
    capture: async (upload: PdfUpload, owner: string) => {
      captured.push({ ...upload, owner });
      return {
        ok: true,
        item: {
          id: "test-item",
          user_id: owner,
          title: upload.filename,
          source_type: "pdf",
          source_url: null,
          raw_file_ref: "test.pdf",
          file_size_bytes: upload.bytes.length,
          extracted_text: null,
          summary: null,
          tags: [],
          project_id: null,
          status: "processing",
          created_at: "2026-11-26T00:00:00Z",
        },
        enqueueError: "unconfirmed",
      };
    },
  });
  const send = (payload: Buffer, extraHeaders: Record<string, string> = headers) =>
    app.inject({ method: "POST", url: "/items/pdf", headers: extraHeaders, payload });

  const response = await send(Buffer.concat([filePart(), end]));
  assert.equal(response.statusCode, 201, response.body);
  assert.equal(response.headers["x-processing-queue"], "unconfirmed");
  assert.equal(response.json().file_size_bytes, bytes.length);
  assert.deepEqual(captured, [{ filename, bytes, owner: userId }]);

  const limit = 6 * 1024 * 1024;
  const maxBytes = Buffer.alloc(limit, 0x20);
  bytes.copy(maxBytes);
  const max = await send(Buffer.concat([filePart(maxBytes), end]));
  assert.equal(max.statusCode, 201, max.body);
  assert.equal(captured[1]?.bytes.length, limit);

  const unsafeField = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="user_id"\r\n\r\nignored\r\n`,
  );
  const invalid: Array<[Buffer, number, string]> = [
    [end, 400, "missing"],
    [Buffer.concat([filePart(), filePart(), end]), 400, "duplicate"],
    [Buffer.concat([filePart(), unsafeField, end]), 400, "extra field"],
    [Buffer.concat([filePart(), Buffer.from(`--${boundary}\r\n`)]), 400, "truncated extra part"],
    [filePart(), 400, "unclosed part"],
    [Buffer.concat([filePart(bytes, filename, "application/pdf", "wrong"), end]), 400, "wrong field"],
    [Buffer.concat([filePart(bytes, "notes.txt"), end]), 415, "extension"],
    [Buffer.concat([filePart(bytes, "../notes.pdf"), end]), 415, "path in filename"],
    [Buffer.concat([filePart(bytes, filename, "application/octet-stream"), end]), 415, "MIME"],
    [Buffer.concat([filePart(Buffer.from("%PDF-fake")), end]), 415, "header"],
    [Buffer.concat([filePart(Buffer.alloc(0)), end]), 415, "empty file"],
    [Buffer.concat([filePart(Buffer.concat([maxBytes, Buffer.from("x")])), end]), 413, "file limit"],
    [Buffer.concat([filePart(), end, Buffer.alloc(limit + 64 * 1024)]), 413, "request limit"],
  ];
  for (const [payload, status, caseName] of invalid) {
    const rejected = await send(payload);
    assert.equal(rejected.statusCode, status, `${caseName}: ${rejected.body}`);
  }
  assert.equal((await send(Buffer.from("{}"), { "content-type": "application/json" })).statusCode, 415);
  assert.equal(captured.length, 2);
  const address = await app.listen({ host: "127.0.0.1", port: 0 });
  const chunkedStatus = await new Promise<number | undefined>((resolve, reject) => {
    const req = request(address + "/items/pdf", {
      method: "POST",
      headers: { ...headers, "transfer-encoding": "chunked" },
    }, (res) => {
      res.resume();
      res.once("end", () => resolve(res.statusCode));
    });
    req.once("error", reject);
    req.write(filePart());
    req.end(Buffer.concat([end, Buffer.alloc(limit + 64 * 1024)]));
  });
  assert.equal(chunkedStatus, 413);
  assert.equal(captured.length, 2);
});

test("PDF requests beyond the in-flight limit receive 429 and slots are released", async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  let release!: () => void;
  let fourStarted!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const started = new Promise<void>((resolve) => { fourStarted = resolve; });
  let calls = 0;
  app.register(pdfUploadRoute, {
    authenticate: createAuthPreHandler(async () => ({ ok: true, user: { id: userId, email: null } })),
    capture: async () => {
      if (++calls === 4) fourStarted();
      await gate;
      return { ok: false, stage: "storage", itemId: "test-item", diagnostics: ["offline"] };
    },
  });

  const send = () => app.inject({
    method: "POST",
    url: "/items/pdf",
    headers,
    payload: Buffer.concat([filePart(), end]),
  });
  const pending = Array.from({ length: 4 }, () => send().then((response) => response));
  try {
    await started;
    const busy = await send();
    assert.equal(busy.statusCode, 429);
  } finally {
    release();
    await Promise.all(pending);
  }
  const recovered = await send();
  assert.equal(recovered.statusCode, 503);
  assert.equal(recovered.json().item_id, "test-item");
});
