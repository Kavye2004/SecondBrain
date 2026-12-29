import { test } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { buildServer } from "../index.js";
import { videoRoute } from "./video.js";

const owner = "759f2444-432e-4fad-bae9-c2079d916cea";
const id = "fa93ae0a-0269-444d-9323-23cf884213eb";
const url = "/items/video/" + id;

test("video upload and playback require authentication", async t => {
  const app = buildServer();
  t.after(() => app.close());
  assert.equal((await app.inject({ url })).statusCode, 401);
  assert.equal((await app.inject({ method: "POST", url: "/items/video" })).statusCode, 401);
});

test("video checks the MIME, extension, header and size before capture", async t => {
  const app = Fastify();
  t.after(() => app.close());
  const names: string[] = [];
  await videoRoute(app, {
    authenticate: async req => { req.user = { id: owner, email: null }; },
    capture: async (upload, user) => {
      assert.equal(user, owner);
      names.push(upload.filename);
      return { ok: false, stage: "storage", itemId: id, diagnostics: [] };
    },
  });
  const header = Buffer.from("000000106674797069736f6d00000000", "hex");
  const send = async (name: string, mime: string, bytes = header) => (await app.inject({
    method: "POST", url: "/items/video", headers: { "content-type": "multipart/form-data; boundary=clip" },
    payload: Buffer.concat([Buffer.from(`--clip\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${mime}\r\n\r\n`),
      bytes, Buffer.from("\r\n--clip--\r\n")]),
  })).statusCode;
  assert.equal(await send("test.mp4", "video/mp4"), 503);
  assert.equal(await send("test.MOV", "video/quicktime"), 503);
  assert.equal(await send("test.mov", "video/mp4"), 415);
  assert.equal(await send("test.mp4", "video/mp4", Buffer.alloc(10)), 415);
  assert.equal(await send("test.mp4", "video/mp4", Buffer.alloc(16777217)), 413);
  assert.deepEqual(names, ["test.mp4", "test.MOV"]);
});

test("only owner-scoped ready paths reach playback and byte ranges survive", async t => {
  const app = Fastify();
  t.after(() => app.close());
  let path = owner + "/" + id + ".mp4";
  let reads = 0;
  await videoRoute(app, {
    authenticate: async req => { req.user = { id: req.headers.authorization ?? owner, email: null }; },
    lookup: async (key, user) => key === id && user === owner ? { raw_file_ref: path, file_size_bytes: 6 } : null,
    stream: async (key, range) => {
      reads++;
      assert.equal(key, path);
      assert.equal(range, "bytes=2-4");
      return new Response("cde", { status: 206, headers: { "content-length": "3", "content-range": "bytes 2-4/6" } });
    },
  });
  const headers = { range: "bytes=2-4" };
  const result = await app.inject({ url, headers });
  assert.equal(result.statusCode, 206);
  assert.equal(result.headers["content-range"], "bytes 2-4/6");
  assert.equal(result.body, "cde");
  assert.equal((await app.inject({ url, headers: { ...headers, authorization: "other" } })).statusCode, 404);
  assert.equal((await app.inject({ url, headers: { range: "bytes=0-1,3-4" } })).statusCode, 416);
  path = "other/" + id + ".mp4";
  assert.equal((await app.inject({ url, headers })).statusCode, 404);
  assert.equal(reads, 1);
});
