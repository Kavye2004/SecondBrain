import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";

import { buildServer } from "../index.js";
import { imageUploadRoute } from "./image-upload.js";

const userId = "9c7e8635-173f-4523-bb85-81f658bef0c6";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAFUlEQVR4nGP8//8/A27AhEduBEsDAKXjAxF9kqZqAAAAAElFTkSuQmCC", "base64");
const jpg = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==", "base64");
const endpoint = "/items/image";
const boundary = "image-test";
const headers = { "content-type": `multipart/form-data; boundary=${boundary}` };

function multipart(bytes: Buffer, name: string, mime: string) {
  return Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${mime}\r\n\r\n`),
    bytes,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
}

test("image uploads require authentication at the production entry point", async (t) => {
  const app = buildServer();
  t.after(() => app.close());
  const response = await app.inject({ method: "POST", url: endpoint, headers, payload: "malformed" });
  assert.equal(response.statusCode, 401);
});

test("image upload accepts PNG and JPEG and rejects spoofed or oversized images", async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  const seen: string[] = [];
  app.register(imageUploadRoute, {
    authenticate: async (request: import("fastify").FastifyRequest) => {
      request.user = { id: userId, email: null };
    },
    capture: async (upload: { filename: string; extension: string; mime: string }, owner: string) => {
      assert.equal(owner, userId);
      seen.push(`${upload.extension}:${upload.mime}`);
      return { ok: false, stage: "storage", itemId: "test", diagnostics: [] };
    },
  });
  const send = (bytes: Buffer, filename: string, mime: string) =>
    app.inject({ method: "POST", url: endpoint, headers, payload: multipart(bytes, filename, mime) });

  assert.equal((await send(png, "test.png", "image/png")).statusCode, 503);
  assert.equal((await send(jpg, "test.jpeg", "image/jpeg")).statusCode, 503);
  assert.deepEqual(seen, ["png:image/png", "jpg:image/jpeg"]);

  const tooManyPixels = Buffer.from(png);
  tooManyPixels.writeUInt32BE(5000, 16);
  tooManyPixels.writeUInt32BE(5000, 20);
  assert.equal((await send(tooManyPixels, "test.png", "image/png")).statusCode, 413);
  assert.equal((await send(Buffer.alloc(6 * 1024 * 1024 + 1), "test.png", "image/png")).statusCode, 413);
  assert.equal((await send(png, "test.jpg", "image/jpeg")).statusCode, 415);
  assert.equal((await send(jpg, "test.png", "image/jpeg")).statusCode, 415);
  assert.equal((await send(png.subarray(0, 36), "test.png", "image/png")).statusCode, 415);
  assert.equal(seen.length, 2);
});
