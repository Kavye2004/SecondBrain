import { test } from "node:test";
import assert from "node:assert/strict";
import { definitionPassages } from "./definition-passages.js";
import { askSavedItems } from "./rag-chat.js";

const q = "What is a Markov decision process?";
const fact = "A Markov decision process has a transition model and a reward function.";
const row = { id: "doc", title: "Artificial Intelligence", source_type: "article", user_id: "me",
  status: "ready", extracted_text: "Markov decision process\n\n" + "Unrelated introduction. ".repeat(600) + fact + "\n\nOther topic." };
const find = (owner: string, query: string) => definitionPassages(owner, query, async () => [row]);
const abstain = async () => ({ status: "insufficient_context", answer: "", citations: [] });

test("retrieves the deep definition even when the whole document missed vector ranking", async () => {
  const result = await askSavedItems("me", q, {}, async () => [], async (_, evidence) => {
    assert.deepEqual(evidence, [{ label: 1, passage: fact }]);
    return abstain();
  }, undefined, find);
  assert.equal(result.answer, fact);
  assert.equal(result.citations[0].item_id, "doc");
  assert.equal(result.citations[0].excerpt, fact);
});

test("ignores other owners, unfinished documents and partial words", async () => {
  const matches = await definitionPassages("me", q, async () => [
    { ...row, user_id: "other" }, { ...row, status: "processing" },
    { ...row, extracted_text: "Markov decision processes" },
  ]);
  assert.deepEqual(matches, []);
});

test("handles PDF line breaks, pagination and repeated mentions", async () => {
  const hits = await definitionPassages("me", "Define Markov decision process", async (owner, cursor) => {
    assert.equal(owner, "me");
    if (!cursor) return Array.from({ length: 12 }, (_, i) => ({ ...row, id: String(i), extracted_text: "intro" }));
    assert.equal(cursor, "11");
    return [{ ...row, extracted_text: row.extracted_text.replace("decision process has", "decision\nprocess has") }];
  });
  assert.ok(hits[0].quote?.includes("decision\nprocess has"));
});

test("ambiguous definitions and unrelated follow-ups cannot use the direct quote fallback", async () => {
  const multiple = await askSavedItems("me", q, {}, async () => [], abstain, undefined,
    (id, question) => definitionPassages(id, question, async () => [row, { ...row, id: "second" }]));
  assert.equal(multiple.status, "insufficient_context");
  const result = await askSavedItems("me", "Who invented it?", {}, async () => [], abstain,
    { question: q, itemId: "doc" }, find);
  assert.equal(result.status, "insufficient_context");
});

test("ordinary questions do not scan the library", async () => {
  assert.deepEqual(await definitionPassages("me", "Where is the umbrella?", async () => assert.fail()), []);
});
