import assert from "node:assert/strict";
import { test } from "node:test";
import { askSavedItems, InvalidChatResponse } from "./rag-chat.js";

const source = {
  id: "saved-item", title: "Umbrella", source_type: "text",
  passage: "I keep a spare umbrella in the entryway closet.", similarity: 0.56,
};
const question = "Where is my extra rain gear?";

test("chat maps model labels to server-owned citations and preserves the owner scope", async () => {
  const result = await askSavedItems("owner-id", question, async (ownerId, input) => {
    assert.equal(ownerId, "owner-id");
    assert.equal(input, question);
    return [source, { ...source, id: "weak-hit", similarity: 0.1 }];
  }, async (input, passages) => {
    assert.equal(input, question);
    assert.deepEqual(passages, [{ label: 1, passage: source.passage }]);
    return { status: "answered", answer: "The entryway closet.", citations: [1, 1] };
  });

  assert.deepEqual(result, {
    status: "answered", answer: "The entryway closet.",
    citations: [{ label: 1, item_id: "saved-item", title: "Umbrella",
      source_type: "text", excerpt: source.passage }],
  });
});

test("chat abstains with no qualifying evidence and with a model abstention", async () => {
  const noHits = await askSavedItems("owner", question, async () => [], async () => {
    assert.fail("No model request is needed without evidence");
  });
  const abstention = await askSavedItems("owner", question, async () => [source], async () =>
    ({ status: "insufficient_context", answer: "", citations: [] }));
  assert.deepEqual(abstention, noHits);
  assert.equal(noHits.status, "insufficient_context");
  assert.deepEqual(noHits.citations, []);
});

test("chat rejects fabricated labels and malformed responses", async () => {
  for (const output of [
    null,
    { status: "answered", answer: "Invented.", citations: [1, 2] },
    { status: "answered", answer: "Uncited.", citations: [] },
    { status: "answered", answer: "Wrong type.", citations: ["1"] },
    { status: "insufficient_context", answer: "Untrusted output.", citations: [] },
  ]) {
    await assert.rejects(askSavedItems("owner", question, async () => [source], async () => output),
      InvalidChatResponse);
  }
});
