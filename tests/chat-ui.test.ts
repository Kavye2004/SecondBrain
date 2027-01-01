import { test } from "node:test";
import assert from "node:assert/strict";
import { chatRequest } from "../frontend/app/chat-api";

const id = "915cbe21-9d7e-42ad-8ef1-52832a393c71";
const auth = { api: "http://localhost:4000", token: "test" };
const ask = { kind: "ask", id: null, question: " Where? " } as const;
const answer = { status: "answered", answer: "Closet", citations: [
  { label: 1, item_id: "note", source_type: "text", title: null, excerpt: "umbrella" },
] };

test("rejects signed-out, invalid and overlong requests locally", async () => {
  let calls = 0;
  const request = async () => { calls++; return Response.json({}); };
  await chatRequest(ask, null, request);
  await chatRequest({ ...ask, question: " " }, auth, request);
  await chatRequest({ ...ask, question: "x".repeat(1001) }, auth, request);
  await chatRequest({ ...ask, id: "../items" }, auth, request);
  await chatRequest({ kind: "list", offset: -1 }, auth, request);
  assert.equal(calls, 0);
});

test("creates once, keeps follow-ups in the session and projects only citation fields", async () => {
  const paths: string[] = [];
  const request: typeof fetch = async (url, init) => {
    assert.equal(init?.method, "POST");
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.equal(new Headers(init.headers).get("Authorization"), "Bearer test");
    paths.push(String(url).replace(auth.api, ""));
    if (paths.length === 1) return Response.json({ id }, { status: 201 });
    assert.deepEqual(JSON.parse(String(init.body)), { question: "Where?" });
    return Response.json({ ...answer, user_id: "private" });
  };
  for (const key of [null, id]) {
    assert.deepEqual(await chatRequest({ ...ask, id: key }, auth, request),
      { id, turn: { question: "Where?", result: answer } });
  }
  const messages = "/chat/sessions/" + id + "/messages";
  assert.deepEqual(paths, ["/chat/sessions", messages, messages]);
});

test("keeps a newly allocated ID on failure and hides backend errors", async () => {
  const result = await chatRequest(ask, auth, async url => String(url).endsWith("/messages")
    ? Response.json({ error: { code: "CHAT_DISABLED", message: "secret" } }, { status: 503 })
    : Response.json({ id }));
  assert.ok("error" in result && result.id === id && !result.error.includes("secret"));
});

test("rejects uncited answers and permits explicit insufficient context", async () => {
  const request = async () => Response.json({ ...answer, citations: [] });
  assert.ok("error" in await chatRequest({ ...ask, id }, auth, request));
  const result = await chatRequest({ ...ask, id }, auth, async () =>
    Response.json({ status: "insufficient_context", answer: "Which item?", citations: [] }));
  assert.ok("turn" in result && result.turn.result.status === "insufficient_context");
});

test("uses paginated owner-scoped history and strips unrelated fields", async () => {
  const turn = { question: "Where?", result: answer };
  const result = await chatRequest({ kind: "open", id, offset: 50 }, auth, async url => {
    assert.equal(String(url), auth.api + "/chat/sessions/" + id + "/messages?offset=50");
    return Response.json({ turns: [{ ...turn, extra: 42 }] });
  });
  assert.deepEqual(result, { turns: [turn] });
});

import { chatTitle } from "../frontend/app/chat-title";

test("automatic titles are readable, preserve Unicode and accept overrides", () => {
  assert.equal(chatTitle("/deep /format bullets Explain orbital resonance?"), "orbital resonance");
  assert.equal(chatTitle("समुद्र नीला क्यों है?"), "समुद्र नीला क्यों है");
  assert.equal(chatTitle(""), "New conversation");
  assert.equal(chatTitle("old", "New name"), "New name");
  assert.equal(Array.from(chatTitle("🌱".repeat(80))).length, 64);
});

test("history search puts the query in the POST body and projects only the list summary", async () => {
  const created_at = "2026-12-01";
  const result = await chatRequest({ kind: "list", query: " Δ + % ", offset: 50 }, auth, async (url, init) => {
    assert.equal(String(url), auth.api + "/chat/sessions/search");
    assert.equal(init?.method, "POST");
    assert.deepEqual(JSON.parse(String(init?.body)), { query: "Δ + %", offset: 50 });
    return Response.json({ sessions: [{ id, created_at, last_activity: "2026-12-14",
      first_question: "Define a nebula?", custom_title: "Night sky", private: "ignored" }] });
  });
  assert.deepEqual(result, { sessions: [{ id, created_at: "2026-12-14", title: "Night sky" }] });
});

test("renames validate the ID and preserve null for reset", async () => {
  const calls: unknown[] = [];
  const request: typeof fetch = async (url, init) => {
    const body = JSON.parse(String(init?.body));
    calls.push([String(url), init?.method, body.title]);
    return Response.json(body);
  };
  for (const title of [null, " Sound ", "   ", "x".repeat(81)]) {
    await chatRequest({ kind: "rename", id, title }, auth, request);
  }
  await chatRequest({ kind: "rename", id: "../other", title: "bad" }, auth, request);
  assert.deepEqual(calls, [null, "Sound"].map(value => [auth.api + "/chat/sessions/" + id, "PATCH", value]));
});

import { buildGraph } from "../frontend/app/graph";

test("graph projects validated links and keeps chat and source namespaces separate", async () => {
  const link = { item_id: id, turns: 2 };
  const row = { id, first_question: "Explain entropy", links: [link], extra: "private" };
  const query = { kind: "graph", offset: 50 } as const;
  const response = await chatRequest(query, auth, async (url, init) => {
    assert.equal(url, auth.api + "/chat/sessions/graph?offset=50");
    assert.equal(init?.cache, "no-store");
    return Response.json({ graph: [row] });
  });
  assert.deepEqual(response, { graph: [{ id, title: "entropy", links: [link] }] });
  assert.ok("graph" in response);
  const chats = [...response.graph, { id: "other", title: "Physics", links: [link] }];
  const nodes = buildGraph(chats, [{ id, title: "Thermodynamics" }]);
  assert.equal(nodes.size, 3);
  assert.equal(nodes.get("Source" + id)?.edges.size, 2);
  assert.equal(nodes.get("Chat" + id)?.edges.get("Source" + id), 2);
  assert.equal(buildGraph(chats, []).get("Chat" + id)?.edges.size, 0);
  assert.ok("error" in await chatRequest(query, auth, async () =>
    Response.json({ graph: [{ ...row, links: [{ ...link, turns: -1 }] }] })));
});

import { askSequence, questions } from "../frontend/app/questions";
import { updateTitle, labelCapture } from "../frontend/app/item-title";

test("questions split on explicit boundaries and retain commands, URLs and decimals", () => {
  assert.deepEqual(questions("/brief 1. Why? 2. Where?\n3) When?"), ["/brief Why?", "/brief Where?", "/brief When?"]);
  assert.deepEqual(questions("Who runs the dig?\nWhere are my keys?"), ["Who runs the dig?", "Where are my keys?"]);
  assert.deepEqual(questions("1. First topic\n2. Second topic"), ["First topic", "Second topic"]);
  const single = "Compare 1.5 and 2.5 at https://example.org/?x=2";
  assert.deepEqual(questions(single), [single]);
});

test("five questions share a session, preserve independent answers and continue after abstention", async () => {
  const order: string[] = [];
  const saved: string[] = [];
  const failure = await askSequence({ ...ask, question: "A? B? C? D? E?" }, async request => {
    assert.ok(request.kind === "ask");
    assert.equal(request.id, order.length ? id : null);
    order.push(request.question);
    return { id, turn: { question: request.question, result: order.length === 2 ?
      { status: "insufficient_context", answer: "Unknown", citations: [] } : { ...answer, status: "answered" } } };
  }, () => {}, (_, turn) => saved.push(turn.result.status));
  assert.equal(failure, null);
  assert.deepEqual(order, ["A?", "B?", "C?", "D?", "E?"]);
  assert.deepEqual(saved, ["answered", "insufficient_context", "answered", "answered", "answered"]);
});

test("failure stops the batch, leaves remaining draft and rejects oversized batches before sending", async () => {
  let draft = "";
  let attempts = 0;
  const result = await askSequence({ ...ask, question: "A? B? C?" }, async () => ++attempts === 1 ?
    { id, turn: { question: "A?", result: { ...answer, status: "answered" } } } : { error: "offline" },
  () => {}, (_, _turn, rest) => { draft = rest; });
  assert.equal(result?.error, "offline");
  assert.equal(attempts, 2);
  assert.equal(draft, "B?\nC?");
  assert.ok(await askSequence({ ...ask, question: "A? B? C? D? E? F?" },
    async () => assert.fail(), () => {}, () => {}));
});

test("title client validates IDs, verifies persistence and distinguishes partial saves", async () => {
  assert.ok(await updateTitle(auth, id, "My notes", async (url, init) => {
    assert.equal(url, auth.api + "/items/" + id + "/title");
    assert.equal(init?.method, "PATCH");
    return Response.json({ title: "My notes" });
  }));
  assert.ok(!await updateTitle(auth, "../", "Title", async () => assert.fail()));
  assert.ok(!await updateTitle(auth, id, "Title", async () => Response.json({ title: "Other" })));
  assert.ok(!await labelCapture(auth, Response.json({}), "Title"));
  assert.ok(await labelCapture(auth, Response.json({}), ""));
});

test("trailing style instructions stay attached and interrupted numbered prompts can be retried", async () => {
  assert.deepEqual(questions("Where is it? Please be concise."), ["Where is it? Please be concise."]);
  let draft = "";
  await askSequence({ ...ask, question: "/brief 1. First\n2. Second\n3. Third" }, async request =>
    request.kind === "ask" && !request.id ?
      { id, turn: { question: request.question, result: { ...answer, status: "answered" } } } : { error: "offline" },
    () => {}, (_, _turn, rest) => { draft = rest; });
  assert.deepEqual(questions(draft), ["/brief Second", "/brief Third"]);
});

test("chat row actions validate IDs, pin explicitly and require confirmed deletion", async () => {
  const result = await chatRequest({ kind:"pin", id, pinned:true }, auth, async (url, init) => {
    assert.equal(String(url), auth.api + "/chat/sessions/" + id + "/pin");
    assert.equal(init?.method, "PATCH");
    assert.equal(init?.body, '{"pinned":true}');
    return Response.json({pinned:true});
  });
  assert.deepEqual(result, {pinned:true});
  const del = {kind:"delete", id} as const;
  assert.deepEqual(await chatRequest(del, auth, async (url, init) => {
    assert.equal(String(url), auth.api + "/chat/sessions/" + id);
    assert.equal(init?.method, "DELETE");
    return new Response(null, {status:204});
  }), {deleted:id});
  assert.ok("error" in await chatRequest(del, auth, async () => new Response(null, {status:404})));
  assert.ok("error" in await chatRequest({...del,id:"../bad"}, auth, async () => new Response(null, {status:204})));
});

test("the active chat reads its own pin state even outside the first history page",async()=>{
  for(const isPinned of [false,true]){
    const result=await chatRequest({kind:"open",id:"12345678-1234-4234-8234-123456789012",offset:0},
      {api:"http://localhost",token:"fixture"},async()=>Response.json({pinned:isPinned,turns:[]}));
    assert.deepEqual(result,{isPinned,turns:[]});
  }
});

test("a mode prefix follows separate questions and a command in the body stays literal",async()=>{
 const {questions}=await import("../frontend/app/questions");
 assert.deepEqual(questions("/teach /brief First? Second?"),["/teach /brief First?","/teach /brief Second?"]);
 assert.deepEqual(questions("What does /teach mean?"),["What does /teach mean?"]);
});
