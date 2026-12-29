import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";
import { buildServer } from "../index.js";
import { deleteItemRoute, removeSaved } from "./delete-item.js";

const id = "915cbe21-9d7e-42ad-8ef1-52832a393c71";
const url = "/items/" + id;

test("delete requires authentication and only passes the verified user and item", async t => {
  const server = buildServer();
  const app = Fastify();
  t.after(async () => { await server.close(); await app.close(); });
  assert.equal((await server.inject({ url, method: "DELETE" })).statusCode, 401);
  let calls = 0;
  await deleteItemRoute(app, {
    authenticate: async req => { req.user = { id: "me", email: null }; },
    remove: async (owner, key) => {
      assert.deepEqual([owner, key], ["me", id]);
      return ++calls === 1 ? "deleted" : "missing";
    },
  });
  assert.equal((await app.inject({ method: "DELETE", url: "/items/bad" })).statusCode, 400);
  assert.equal((await app.inject({ method: "DELETE", url, payload: { user_id: "someone" } })).statusCode, 400);
  assert.equal((await app.inject({ method: "DELETE", url })).statusCode, 204);
  assert.equal((await app.inject({ method: "DELETE", url })).statusCode, 404);
  assert.equal(calls, 2);
});

test("all six types including failed uploads use only their own paths", async () => {
  for (const [source_type, bucket, ext] of [
    ["text","",""], ["article","",""], ["pdf","pdfs","pdf"], ["image","images","jpg"],
    ["image","images","png"], ["audio","audio","wav"], ["audio","audio","m4a"],
    ["video","videos","mp4"], ["video","videos","mov"],
  ] as const) {
    const path = ext ? "me/" + id + "." + ext : null;
    const calls: unknown[] = [];
    const result = await removeSaved("me", id, {
      read: async (user, key) => {
        assert.deepEqual([user, key], ["me", id]);
        return { source_type, status: "failed", raw_file_ref: path, file_size_bytes: path ? 20 : null };
      },
      unlink: async (name, key) => { calls.push([name, key]); },
      erase: async (user, key) => { calls.push([user, key]); return true; },
    });
    assert.equal(result, "deleted");
    assert.deepEqual(calls, path ? [["secondbrain-" + bucket, path], ["me", id]] : [["me", id]]);
  }
});

test("foreign, invalid, uploading and storage failures do not erase rows", async () => {
  const row = { source_type: "video", status: "processing", file_size_bytes: 20, raw_file_ref: null };
  const store = { unlink: async () => assert.fail(), erase: async () => assert.fail() };
  assert.equal(await removeSaved("me", id, { ...store, read: async () => null }), "missing");
  assert.equal(await removeSaved("me", id, { ...store, read: async () => row }), "uploading");
  for (const raw_file_ref of ["them/" + id + ".mp4", "me/another.mov", "me/" + id + ".wav"]) {
    assert.equal(await removeSaved("me", id, { ...store, read: async () => ({ ...row, raw_file_ref }) }), "blocked");
  }
  await assert.rejects(removeSaved("me", id, { ...store,
    read: async () => ({ ...row, raw_file_ref: "me/" + id + ".mp4" }),
    unlink: async () => { throw Error("storage offline"); },
  }), /storage offline/);
});
