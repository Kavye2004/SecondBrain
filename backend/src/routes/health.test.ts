import { test } from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../index.js";

test("GET /health returns 200 and status ok", async () => {
  const app = buildServer();
  const response = await app.inject({ method: "GET", url: "/health" });

  assert.equal(response.statusCode, 200);
  const body = response.json();
  assert.equal(body.status, "ok");
  assert.ok(body.timestamp);

  await app.close();
});

test("GET /unknown-route returns 404 with consistent error shape", async () => {
  const app = buildServer();
  const response = await app.inject({ method: "GET", url: "/unknown-route" });

  assert.equal(response.statusCode, 404);
  const body = response.json();
  assert.equal(body.error.code, "NOT_FOUND");

  await app.close();
});
