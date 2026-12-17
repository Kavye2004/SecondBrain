import { test } from "node:test";
import assert from "node:assert/strict";
import { definitionPassages } from "./definition-passages.js";
import { askSavedItems } from "./rag-chat.js";

test("definition lookup generalizes across topic, position, document type and phrasing", async () => {
  for (const [term, description] of [
    ["Tidal locking", "is a rotation synchronized with an orbit."],
    ["Flocculation", "describes the grouping of dispersed particles."],
    ["Écoute active", "is attentive listening with feedback."],
    ["ध्वनि तरंग", "is a pressure disturbance in a medium."],
  ]) {
    const fact = term + " " + description;
    for (const [index, prefix] of ["Define ", "What is ", "Explain ", "Describe "].entries()) {
      const question = prefix + term.toUpperCase() + "?";
      const hits = await definitionPassages("owner", question, async () => [
        { id: "source", user_id: "owner", status: "ready", source_type: ["article", "pdf", "audio", "image"][index],
          title: null, extracted_text: "Context. ".repeat(index * 1700) + fact },
      ]);
      assert.equal(hits[0]?.quote, fact);
    }
  }
});

test("irrelevant snippets and unknown terms cannot trigger a confident quote", async () => {
  const source = { id: "one", user_id: "me", status: "ready", title: null, source_type: "text",
    extracted_text: "Topics include biochar. The workshop starts at noon." };
  for (const q of ["Define biochar", "What is biocharcoal?", "Explain optical depth"]) {
    const result = await askSavedItems("me", q, {}, async () => [], async () =>
      ({ status: "insufficient_context", answer: "", citations: [] }), undefined,
      (owner, query) => definitionPassages(owner, query, async () => [source]));
    assert.equal(result.status, "insufficient_context");
    assert.deepEqual(result.citations, []);
  }
});
