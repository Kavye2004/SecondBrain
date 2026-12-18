import { test } from "node:test";
import assert from "node:assert/strict";
import { directFact } from "./direct-facts.js";
import { askSavedItems } from "./rag-chat.js";

const rows = (...texts: string[]) => texts.map((passage, i) =>
  ({ id: String(i), passage, title: null, source_type: "text", similarity: 0.8 }));

test("durations require matching subject, action, qualifiers and units", () => {
  const q = "How many minutes does Nova need to rest during calibration?";
  const fact = (n: number) => "During calibration the Nova sensor must stay idle for " + n + " minutes.";
  for (const n of [25, 42, 119]) assert.equal(directFact(q, rows(fact(n)), false)?.answer, n + " minutes");
  for (const unrelated of ["During inspection the Nova sensor must stay idle for 25 minutes.",
    fact(23).replace("minutes", "hours"), fact(35).replace("must", "must not")])
    assert.equal(directFact(q, rows(unrelated), false), undefined);
  assert.equal(directFact(q, rows(fact(23), fact(52)), false), undefined);
  assert.equal(directFact("How many hours must resin cure?", rows("Resin must cure for 17 hours."), false)?.answer, "17 hours");
});

test("only add two explicit same-unit counts", () => {
  assert.match(directFact("How many strings are there altogether?",
    rows("The first instrument has four strings and the second has six."), false)!.answer, /^10 strings/);
  const q = "How many cones in total?";
  assert.match(directFact(q, rows("A bin holds 18 cones and the crate holds three cones."), false)!.answer, /^21 cones/);
  for (const text of ["A bin holds 18 cones and the crate holds three lids.",
    "A bin holds 18 cones or the crate holds three.", "A bin holds 18 cones and the crate holds about three."])
    assert.equal(directFact(q, rows(text), false), undefined);
});

test("ordinal extraction stays scoped to a single unambiguous follow-up", () => {
  const row = rows("The parcel is on the fourth rack.");
  assert.equal(directFact("Which rack is it on?", row, true)?.answer, "fourth rack");
  assert.equal(directFact("Which rack is it on?", row, false), undefined);
  assert.equal(directFact("Which rack is it on?", rows("On the second rack or on the fourth rack."), true), undefined);
  assert.equal(directFact("When did I buy it?", row, true), undefined);
});

test("event years use both sources, independent of retrieval order, with no model calls", async () => {
  const notes = rows("The fictional planet Velmora has three natural satellites. Its orbital period is 486 Earth days. The planet was discovered by Dr. Elena Moris in 2041.",
    "The ancient settlement of Dorvian was discovered in 1987. Archaeologists recovered 63 ceramic vessels.");
  for (const [q, expected] of [
    ["Which happened earlier, the discovery of Dorvian or Velmora?", "Dorvian"],
    ["How many years separate the discoveries of Dorvian and Velmora?", "54 years"],
  ]) {
    const result = await askSavedItems("fixture", q, {}, async () => notes, async () => assert.fail("unnecessary generation"));
    assert.ok(result.answer.startsWith(expected));
    assert.equal(result.citations.length, 2);
  }
  const q = "How many years separate the launches of Amber and Violet?";
  assert.equal(directFact(q, rows("Amber launched in 1998.", "Violet launched in 2020."), false)?.answer.split(" (")[0], "22 years");
  assert.equal(directFact(q, rows("Amber launched in 1998.", "Violet closed in 2020."), false), undefined);
  assert.equal(directFact(q, rows("Amber launched in 1998.", "Violet launched in 2020.", "Amber launched in 2015."), false), undefined);
});

test("avoid assigning other events or another entity's dates to a comparison", () => {
  const q = "Which launched earlier, Alder or Rowan?";
  const first = "The satellite Alder was launched in 2001.";
  for (const second of ["Rowan was planned in 2000.", "Rowan was not launched in 2002.",
    "The rocket Rowan is red. The satellite was launched in 2002.", "Rowan launched in 2005 and crashed in 2006."])
    assert.equal(directFact(q, rows(first, second), false), undefined);
  const shared = rows("Alder launched in 2001. Rowan launched in 2002.");
  assert.deepEqual(directFact(q, shared, false)?.labels, [1]);
});
