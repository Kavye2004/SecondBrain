import assert from "node:assert/strict";
import { test } from "node:test";
import { askSavedItems } from "./rag-chat.js";
import { followUpTopic, refersToTopic } from "./chat-context.js";

test("a cited multi-sentence note anchors a sequence and does not license a missing date", async t => {
  const passage = "My field lenses are in a navy pouch on the third rack. The pouch has a silver tag.";
  const pairs = [
    ["Where are my field lenses?", "in a navy pouch on the third rack"],
    ["What colour is the pouch?", "navy"],
    ["Which rack is it on?", "third rack"],
    ["How can I recognise it?", "a silver tag"],
    ["When did I buy it?", "on the third rack"],
  ];
  let reviews = 0;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const data = JSON.parse(body.messages[1].content);
    assert.deepEqual(data.sources, [{ label: 1, passage }]);
    assert.equal(data.sentences, undefined);
    const index = pairs.findIndex(([q]) => q === data.question);
    assert.ok(index >= 0);
    assert.notEqual(index, 2);
    if (index >= 3) assert.ok(data.previousQuestion.includes(pairs[1][0]));
    const review = body.format.required.includes("evidence");
    if (index === 3) assert.ok(review, "explicit mark only needs verification");
    if (review) {
      reviews++;
      assert.equal(body.format.properties.evidence.items.type, "object");
    }
    const value = review ? { supported: true, evidence: [{ label: 1, quote: passage.split(". ")[index === 3 ? 1 : 0] }] } :
      { status: "answered", answer: pairs[index][1], citations: [1] };
    return Response.json({ done: true, done_reason: "stop", message: { content: JSON.stringify(value) } });
  });
  const turns: { question: string; result: Awaited<ReturnType<typeof askSavedItems>> }[] = [];
  for (const [index, [q, answer]] of pairs.entries()) {
    const topic = refersToTopic(q) ? followUpTopic(turns) : undefined;
    if (index >= 2) assert.equal(topic?.itemId, "note");
    const result = await askSavedItems("owner", q, {}, async () => [
      { id: "note", title: null, source_type: "text", similarity: .9, passage },
    ], undefined, topic);
    if (index < 4) {
      assert.equal(result.answer, index === 3 ? "The pouch has a silver tag." : answer);
      assert.equal(result.citations[0].item_id, "note");
    } else {
      assert.equal(result.status, "insufficient_context");
      assert.deepEqual(result.citations, []);
    }
    turns.unshift({ question: q, result });
  }
  assert.equal(reviews, 3);
});
