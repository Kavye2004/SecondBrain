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
  assert.deepEqual(followUpTopic([{ ...original, question: follow }, original]), { ...topic, recentQuestion: follow });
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

test("two matching umbrella notes allow a location follow-up and conflicting locations do not", async () => {
  const question = "Where do I keep the spare umbrella";
  const citations = [
    { item_id: "a", source_type: "text", excerpt: "I keep a spare umbrella in the entryway closet for rainy mornings." },
    { item_id: "b", source_type: "text", excerpt: "I keep a spare umbrella inside the entryway closet for rainy mornings. Its identification code is Bl" },
  ];
  const turn = { question, result: { status: "answered", citations } };
  const current = "Where exactly I keep it";
  assert.ok(refersToTopic(current));
  const anchor = followUpTopic([turn]);
  assert.deepEqual(anchor, { question, itemId: "a", alternatives: ["b"] });
  const rows = citations.map(c => ({ id: c.item_id, title: null, passage: c.excerpt, source_type: "text", similarity: 0.6 }));
  const reply = await askSavedItems("owner", current, {}, async (owner, q) => {
    assert.equal(owner, "owner");
    assert.equal(q, question);
    return [...rows, { ...rows[0], id: "unrelated" }];
  }, async (_q, passages, _settings, previous) => {
    assert.equal(previous, question);
    assert.equal(passages.length, 2);
    return { status: "answered", answer: "Entryway closet", citations: [1, 2] };
  }, anchor);
  assert.equal(reply.citations.length, 2);
  citations[1].excerpt = "I keep a spare umbrella inside the garage for rainy mornings.";
  assert.equal(followUpTopic([turn]), undefined);
  rows[1].passage = citations[1].excerpt;
  const conflict = await askSavedItems("owner", current, {}, async () => rows,
    async () => assert.fail("conflicting sources"), anchor);
  assert.equal(conflict.status, "insufficient_context");
});

test("a short PDF follow-up reuses its source and lists complete entries instead of selecting one span", async () => {
  const question = "What are the contents of CSE_MNIT.pdf like the index of the pdf ?";
  const current = "Tell the contents";
  assert.ok(refersToTopic(current));
  assert.ok(!refersToTopic("Tell the contents of other.pdf"));
  const source = { id: "pdf", title: "CSE_MNIT.pdf", source_type: "pdf", similarity: 0.56,
    passage: "Syllabi\nContents\nTentative UG(CSE) Scheme ........... 2\nSemester-wise Scheme......... 7\n1st Semester ....... 9\n\nNext chapter" };
  const anchor = followUpTopic([
    { question: current, result: { status: "insufficient_context", citations: [] } },
    { question, result: { status: "answered", citations: [{ item_id: source.id }] } },
  ]);
  assert.deepEqual(anchor, { question, itemId: source.id });
  for (const input of [current, question]) {
    const result = await askSavedItems("owner", input, {}, async (_id, q) => {
      assert.equal(q, question);
      return [source];
    }, async () => assert.fail("index should use extracted rows"), input === current ? anchor : undefined);
    assert.match(result.answer, /Scheme — p. 2\nSemester-wise Scheme — p. 7\n1st Semester — p. 9/);
    assert.equal(result.citations[0].item_id, "pdf");
    assert.ok(!result.citations[0].excerpt.includes("Next chapter"));
  }
});

test("a chained pronoun gets the immediate question while retrieval keeps the original anchor", async () => {
  const second = "How many satellites does it have?";
  const first = "Who found the planet?";
  const anchor = followUpTopic([second, "When did she find it?", first].map(question => ({ ...original, question })));
  assert.equal(anchor?.question, first);
  assert.ok(refersToTopic("When did she arrive?"));
  assert.ok(refersToTopic("What are their names?"));
  await askSavedItems("owner", "What are their names?", {}, async (_, query) => {
    assert.equal(query, first);
    return [{ id: "note", title: null, source_type: "text", similarity: 0.8, passage: "Two satellites, A and B." }];
  }, async (_question, _sources, _settings, previous) => {
    assert.equal(previous, first + "\n" + second);
    return { status: "answered", answer: "A and B", citations: [1] };
  }, anchor);
});

test("a missed pronoun follow-up preserves scope while a new failed topic blocks reuse", () => {
  const result = { status: "insufficient_context", citations: [],
    answer: "I couldn’t find enough information in your saved items to answer that." };
  const missed = { question: "What size is it?", result };
  assert.deepEqual(followUpTopic([missed, original]), topic);
  assert.equal(followUpTopic([missed, { question: "Where are my shoes?", result }, original]), undefined);
});

test("a failed follow-up naming another subject must not revive an earlier anchor", () => {
  const missed = { question: "Is it related to Neptune?", result: { status: "insufficient_context", citations: [],
    answer: "I couldn’t find enough information in your saved items to answer that." } };
  assert.equal(followUpTopic([missed, original]), undefined);
});
