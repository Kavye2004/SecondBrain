import assert from "node:assert/strict";
import { test } from "node:test";
import { followUpTopic, refersToTopic } from "./chat-context.js";
import { askSavedItems } from "./rag-chat.js";

const original = {
  question: "/brief Where is my spare umbrella?",
  result: { status: "answered", citations: [{ item_id: "note" }] },
};
const follow = "When might I need it?";
const topic = { question: "Where is my spare umbrella?", itemId: "note" };

test("follow-ups resolve through consecutive same-source turns and drop old commands", () => {
  assert.ok(refersToTopic(follow));
  assert.ok(!refersToTopic("Where are my batteries?"));
  assert.deepEqual(followUpTopic([{ ...original, question: follow }, original]), topic);
  assert.equal(followUpTopic([]), undefined);
  for (const result of [
    { status: "insufficient_context", citations: [] },
    { status: "answered", citations: [{ item_id: "a" }, { item_id: "b" }] },
    { status: "answered", citations: [{ item_id: "different" }] },
  ]) {
    assert.equal(followUpTopic([{ question: follow, result }, original]), undefined);
  }
});

test("follow-ups re-retrieve the anchor for the same owner and cite only current evidence", async () => {
  const item = { id: "note", passage: "For rainy mornings.", title: null, source_type: "text", similarity: 0.55 };
  const result = await askSavedItems("owner", follow, { format: "bullets" }, async (owner, query) => {
    assert.equal(owner, "owner");
    assert.equal(query, topic.question);
    return [{ ...item, id: "other" }, item];
  }, async (input, passages, _settings, previous) => {
    assert.equal(previous, topic.question);
    assert.ok(input.includes(follow));
    assert.deepEqual(passages, [{ label: 1, passage: item.passage }]);
    return { status: "answered", answer: "rainy mornings", citations: [1] };
  }, topic);
  assert.equal(result.answer, "- rainy mornings");
  assert.equal(result.citations[0].item_id, item.id);
  for (const rows of [[], [{ ...item, id: "other" }], [{ ...item, similarity: 0.1 }]]) {
    const missing = await askSavedItems("owner", follow, {}, async () => rows,
      async () => assert.fail("no generation without fresh evidence"), topic);
    assert.equal(missing.status, "insufficient_context");
  }
});
