import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";

import { buildServer } from "../index.js";
import { audioUploadRoute } from "./audio-upload.js";

const endpoint = "/items/audio";
const boundary = "audio-test";
const headers = { "content-type": `multipart/form-data; boundary=${boundary}` };

function wav(samples: number) {
  const bytes = Buffer.alloc(44 + samples * 2);
  bytes.write("RIFF");
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(16_000, 24);
  bytes.writeUInt32LE(32_000, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(samples * 2, 40);
  return bytes;
}

test("the production audio upload route requires authentication", async (t) => {
  const app = buildServer();
  t.after(() => app.close());
  assert.equal((await app.inject({ method: "POST", url: endpoint, headers, payload: "bad" })).statusCode, 401);
});

function sendAudio(app: ReturnType<typeof Fastify>, bytes: Buffer, filename: string, mime: string) {
  return app.inject({
    method: "POST", url: endpoint, headers,
    payload: Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`),
      bytes,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]),
  });
}

test("audio upload enforces the WAV format, size and duration before capture", async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  const owner = "9c7e8635-173f-4523-bb85-81f658bef0c6";
  const testClip = wav(30 * 16_000);
  let captures = 0;
  await app.register(async (scope) => audioUploadRoute(scope, {
    authenticate: async (request) => { request.user = { id: owner, email: null }; },
    capture: async (upload, userId) => {
      assert.equal(userId, owner);
      assert.deepEqual(upload, { bytes: testClip, filename: "sample.wav" });
      captures++;
      return { ok: false, stage: "storage", itemId: "test", diagnostics: [] };
    },
  }));
  const send = (bytes: Buffer, mime = "audio/wav") => sendAudio(app, bytes, "sample.wav", mime);

  assert.equal((await send(testClip)).statusCode, 503);
  assert.equal((await send(testClip, "audio/x-wav")).statusCode, 503);
  assert.equal((await send(testClip, "audio/mpeg")).statusCode, 415);
  assert.equal((await send(wav(480_001))).statusCode, 413);
  assert.equal((await send(Buffer.alloc(1024 * 1024 + 1))).statusCode, 413);
  assert.equal((await send(testClip.subarray(0, 60))).statusCode, 415);
  const stereo = wav(100);
  stereo.writeUInt16LE(2, 22);
  assert.equal((await send(stereo)).statusCode, 415);
  assert.equal(captures, 2);
});

test("M4A requires a matching audio media type and a supported container header", async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  const m4aHeader = Buffer.from("00000018667479704d344120000002004d34412069736f6d", "hex");
  const accepted: string[] = [];
  await app.register(async (scope) => audioUploadRoute(scope, {
    authenticate: async (request) => { request.user = { id: "owner", email: null }; },
    capture: async ({ filename, bytes }) => {
      assert.deepEqual(bytes, m4aHeader);
      accepted.push(filename);
      return { ok: false, stage: "storage", itemId: "test", diagnostics: [] };
    },
  }));
  assert.equal((await sendAudio(app, m4aHeader, "Memo.M4A", "audio/mp4")).statusCode, 503);
  assert.equal((await sendAudio(app, m4aHeader, "Memo.m4a", "audio/x-m4a")).statusCode, 503);
  assert.equal((await sendAudio(app, m4aHeader, "Memo.m4a", "video/mp4")).statusCode, 415);
  assert.equal((await sendAudio(app, m4aHeader, "Memo.m4a", "audio/wav")).statusCode, 415);
  assert.equal((await sendAudio(app, wav(20), "Memo.m4a", "audio/mp4")).statusCode, 415);
  assert.equal((await sendAudio(app, m4aHeader.subarray(0, 20), "Memo.m4a", "audio/mp4")).statusCode, 415);
  assert.deepEqual(accepted, ["Memo.M4A", "Memo.m4a"]);
});
