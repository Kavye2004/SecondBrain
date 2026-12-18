import assert from "node:assert/strict";
import { test } from "node:test";
import { checkedLabels, subjects, wrongProperty } from "./evidence.js";
import { comparisonPassages } from "./definition-passages.js";
import { askSavedItems } from "./rag-chat.js";

const question = "Which opened earlier, North Pier or East Dock?";
const facts = ["North Pier opened in 1981.", "East Dock opened in 2004."];
const sources = facts.map((passage, i) => ({ label: i + 1, passage }));
const evidence = facts.map((quote, i) => ({ label: i + 1, quote }));
const retrieve = async () => facts.map((passage, i) => ({
  id: String(i), title: null, source_type: "text", passage, similarity: 0.8,
}));
const chat = (data: unknown) => Response.json({ done: true, done_reason: "stop", message: { content: JSON.stringify(data) } });

test("observed failures are rejected alongside unrelated domains", async () => {
  for (const [q, answer, passage] of [
    ["When did I purchase it?", "on the second shelf of my bedroom cupboard.", "It is on the second shelf of my bedroom cupboard."],
    ["Which company manufactured the NEXORA switch?", "The experimental NEXORA network uses a star topology.", "The experimental NEXORA network uses a star topology."],
    ["What species are the seedlings?", "seedlings", "There are 164 seedlings."],
    ["Which breed are the horses?", "The horses", "Our horses live outside."],
    ["Who built the statue?", "Downtown", "The statue stands downtown."],
  ]) {
    const result = await askSavedItems("owner", q, {}, async () => [{ ...(await retrieve())[0], passage }],
      async () => ({ status: "answered", answer, citations: [1] }));
    assert.equal(result.status, "insufficient_context");
    assert.deepEqual(result.citations, []);
  }
  assert.ok(!wrongProperty("What species are the trees?", "oak", ["The trees are oak."]));
  assert.ok(!wrongProperty("When was it held?", "on Wednesday", ["It was held on Wednesday."]));
  assert.ok(!wrongProperty("Which company built the pier?", "Vela", ["Vela built the pier."]));
});

test("comparisons require verbatim evidence covering both names, including a shared document", () => {
  assert.deepEqual(subjects(question), ["north pier", "east dock"]);
  assert.deepEqual(subjects("Does NEXORA have more ports than Silver Echo has musicians?"), ["nexora", "silver echo"]);
  for (const invalid of [null, {}, { supported: false, evidence }, { supported: true, evidence: [evidence[0]] },
    { supported: true, evidence: [evidence[0], { label: 2, quote: "East Dock opened in 1990." }] },
    { supported: true, evidence: [evidence[0], { ...evidence[1], label: 1 }] }])
    assert.deepEqual(checkedLabels(invalid, sources, question), []);
  assert.deepEqual(checkedLabels({ supported: true, evidence }, sources, question), [1, 2]);
  assert.deepEqual(checkedLabels({ supported: true, evidence: evidence.map(row => ({ ...row, label: 1 })) },
    [{ label: 1, passage: facts.join(" ") }], question), [1]);
});

test("local review recovers missing comparison citation only with matching support", async t => {
  // Exercise model review on a non-calendar comparison.
  const compare = "Which is larger, North Pier or East Dock?";
  const areas = async () => (await retrieve()).map((row, i) => ({ ...row,
    passage: i ? "East Dock spans 15 acres." : "North Pier spans 22 acres." }));
  const pair = (await areas()).map((row, i) => ({ label: i + 1, quote: row.passage }));
  let review = pair;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (body.format.required.includes("evidence")) {
      assert.equal(JSON.parse(body.messages[1].content).answer, "North Pier");
      return chat({ supported: true, evidence: review });
    }
    return chat({ status: "answered", answer: "North Pier", citations: [1] });
  });
  const result = await askSavedItems("owner", compare, {}, areas);
  assert.deepEqual(result.citations.map(row => row.item_id), ["0", "1"]);
  review = [pair[0], { ...pair[1], label: 99 }];
  assert.equal((await askSavedItems("owner", compare, {}, areas)).status, "insufficient_context");
  review = pair.slice(0, 1);
  assert.equal((await askSavedItems("owner", compare, {}, areas)).status, "insufficient_context");
});

test("an unrelated but exact extract cannot bypass local review", async t => {
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const keys = JSON.parse(String(init.body)).format.required;
    if (keys.includes("evidence")) return chat({ supported: false, evidence: [] });
    if (keys.includes("span")) return chat({ span: "1981", label: 1 });
    return chat({ status: "insufficient_context", answer: "", citations: [] });
  });
  const result = await askSavedItems("owner", "How many people attended?", {}, retrieve);
  assert.equal(result.status, "insufficient_context");
});

test("bounded comparison scan excludes other owners and finds a late mention", async () => {
  const row = { id: "id", user_id: "owner", status: "ready", title: null, source_type: "pdf",
    extracted_text: "Intro. ".repeat(500) + facts[1] };
  const result = await comparisonPassages("owner", ["east dock"], async owner => {
    assert.equal(owner, "owner");
    return [{ ...row, user_id: "other", id: "foreign" }, { ...row, status: "failed", id: "failed" }, row];
  });
  assert.deepEqual(result.map(hit => hit.id), ["id"]);
  assert.ok(result[0].passage.includes(facts[1]));
  assert.equal((await comparisonPassages("owner", ["east do"], async () => [row])).length, 0);
});

test("review failures expose distinct stage codes without disclosing user data", () => {
  const seen: string[] = [];
  const trace = (stage: string) => seen.push(stage);
  for (const raw of [
    { supported: false, evidence: [] },
    { supported: true, evidence: [1, 2] },
    { supported: true, evidence: [{ label: 1, quote: "private answer" }] },
    { supported: true, evidence: evidence.slice(0, 1) },
  ]) assert.deepEqual(checkedLabels(raw, sources, question, trace), []);
  assert.deepEqual(seen, ["review-unsupported", "review-invalid-label", "review-quote-mismatch", "review-missing-subject"]);
});
