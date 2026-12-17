import { test } from "node:test";
import assert from "node:assert/strict";
import { quantityMismatch } from "./answer-fit.js";
import { askSavedItems } from "./rag-chat.js";

const passage = "The west greenhouse contains 244 seedlings. The east greenhouse contains 31 seedlings.";
const question = "What species are the seedlings?";
const retrieve = async () => [{ id: "a", title: null, source_type: "text", similarity: 0.9, passage }];

test("abstains for both observed responses even with a valid citation", async () => {
  for (const answer of [passage, "192 seedlings"]) {
    const result = await askSavedItems("fixture", question, {}, retrieve, async () =>
      ({ status: "answered", answer, citations: [1] }));
    assert.equal(result.status, "insufficient_context");
    assert.deepEqual(result.citations, []);
  }
});

test("an exact substring cannot rescue an unrelated quantity after abstention", async t => {
  t.mock.method(globalThis, "fetch", async (_url: Parameters<typeof fetch>[0], init: RequestInit) => {
    const span = JSON.parse(String(init.body)).format.required.includes("span");
    const payload = span ? { label: 1, span: "244 seedlings" } :
      { status: "insufficient_context", answer: "", citations: [] };
    return Response.json({ done: true, done_reason: "stop", message: { content: JSON.stringify(payload) } });
  });
  const result = await askSavedItems("fixture", question, {}, retrieve);
  assert.equal(result.status, "insufficient_context");
  assert.equal(result.citations.length, 0);
});

test("unseen categorical requests reject counts but retain identified types and numerical facts", () => {
  assert.ok(quantityMismatch("Which brand are the cameras?", "The studio holds 38 cameras."));
  assert.ok(quantityMismatch("What material are the tiles?", "Twelve tiles"));
  assert.ok(!quantityMismatch(question, "The greenhouse contains 42 oak seedlings."));
  assert.ok(!quantityMismatch("What type of connector?", "USB Type 3"));
  assert.ok(!quantityMismatch("What class is the device?", "Class 2"));
  assert.ok(!quantityMismatch("How many seats are available?", "19 seats"));
  assert.ok(!quantityMismatch("Which platform is it?", "Platform 6"));
});
