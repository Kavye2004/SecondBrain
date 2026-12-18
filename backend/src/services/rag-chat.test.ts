import assert from "node:assert/strict";
import { test } from "node:test";
import { askSavedItems, InvalidChatResponse } from "./rag-chat.js";

const source = {
  id: "saved-item", title: "Umbrella", source_type: "text",
  passage: "I keep a spare umbrella in the entryway closet.", similarity: 0.56,
};
const question = "Where is my extra rain gear?";

test("chat maps model labels to server-owned citations and preserves the owner scope", async () => {
  const result = await askSavedItems("owner-id", question, {}, async (ownerId, input) => {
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
  const noHits = await askSavedItems("owner", question, {}, async () => [], async () => {
    assert.fail("No model request is needed without evidence");
  });
  const abstention = await askSavedItems("owner", question, {}, async () => [source], async () =>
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
    await assert.rejects(askSavedItems("owner", question, {}, async () => [source], async () => output),
      InvalidChatResponse);
  }
});

test("chat retries a styled abstention with the original grounding prompt and formats the validated answer", async t => {
  const prompts: string[] = [];
  const signals: (AbortSignal | null | undefined)[] = [];
  t.mock.method(globalThis, "fetch", async (url: Parameters<typeof fetch>[0], init: RequestInit) => {
    assert.equal(url, "http://127.0.0.1:11434/api/chat");
    const request = JSON.parse(String(init.body));
    if (request.format.required.includes("evidence")) {
      const payload = JSON.parse(request.messages[1].content);
      assert.deepEqual(payload.sources, [{ label: 1, passage: source.passage }]);
      return Response.json({ done: true, done_reason: "stop", message: { content: JSON.stringify({
        supported: true, evidence: [{ label: 1, quote: source.passage }],
      }) } });
    }
    assert.equal(request.format.type, "object");
    assert.match(request.messages[0].content, /only facts directly supported/);
    assert.match(request.messages[0].content, /A paraphrase can be supported/);
    assert.match(request.messages[0].content, /Use only the passages supplied with the actual question/);
    prompts.push(request.messages[0].content);
    signals.push(init.signal);
    assert.deepEqual(JSON.parse(request.messages[1].content), {
      question, sources: [{ label: 1, passage: source.passage }],
    });
    return Response.json({
      done: true, done_reason: "stop",
      message: { content: JSON.stringify(prompts.length === 1
        ? { status: "insufficient_context", answer: "", citations: [] }
        : { status: "answered", answer: "The entryway closet.", citations: [1] }) },
    });
  });

  const result = await askSavedItems("owner", question, { detail: "brief", format: "bullets" }, async () => [source]);
  assert.equal(prompts.length, 2);
  assert.match(prompts[0], /one or two short sentences/);
  assert.equal(prompts[0].split(" Apply these presentation preferences")[0], prompts[1]);
  assert.equal(signals[0], signals[1]);
  assert.equal(result.status, "answered");
  assert.equal(result.answer, "- The entryway closet.");
  assert.equal(result.citations[0].item_id, source.id);
});

test("extractive fallback validates the selected span against its own passage", async t => {
  let selection: unknown = { label: 1, span: "entryway closet" };
  const absent = { status: "insufficient_context", answer: "", citations: [] };
  t.mock.method(globalThis, "fetch", async (_url: Parameters<typeof fetch>[0], init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (body.format.required.includes("evidence")) {
      const payload = JSON.parse(body.messages[1].content);
      assert.deepEqual(payload.sources, [{ label: 1, passage: source.passage }]);
      return Response.json({ done: true, done_reason: "stop", message: { content: JSON.stringify({
        supported: true, evidence: [{ label: 1, quote: source.passage }],
      }) } });
    }
    const extract = body.format.required.includes("span");
    if (extract) {
      assert.equal(body.think, false);
      assert.equal(body.options.num_predict, 128);
    }
    return Response.json({ done: true, done_reason: "stop",
      message: { content: JSON.stringify(extract ? selection : absent) } });
  });
  const ask = () => askSavedItems("owner", question, { format: "bullets" }, async () =>
    [source, { ...source, id: "second", passage: "A different passage." }]);
  const result = await ask();
  assert.equal(result.answer, "- entryway closet");
  assert.equal(result.citations[0].item_id, source.id);
  selection = { label: 0, span: "" };
  assert.equal((await ask()).status, "insufficient_context");
  for (selection of [{ label: 2, span: "entryway closet" }, { label: 9, span: "invented" },
    { label: 1, span: " " }, { label: 0, span: "bad" }, null]) {
    await assert.rejects(ask(), InvalidChatResponse);
  }
});
