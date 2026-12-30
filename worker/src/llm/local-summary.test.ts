import { test } from "node:test";
import assert from "node:assert/strict";
import type { Item } from "@second-brain/shared";
import { localSummary } from "./local-summary.js";
import { enrichLocally } from "../jobs/local-enrichment.js";

test("local summaries use loopback only, limit text and normalize output", async t => {
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "http://127.0.0.1:11434/api/chat");
    const body = JSON.parse(String(init.body));
    assert.equal(body.think, false);
    assert.equal(body.messages[1].content.length, 12000);
    assert.equal(new Headers(init.headers).has("authorization"), false);
    return Response.json({ done: true, done_reason: "stop", message: { content: JSON.stringify({
      summary: "One. Two. Three. Four.", tags: ["#AI", "ai", "learning", "network"],
    }) } });
  });
  assert.deepEqual(await localSummary("a".repeat(14000)),
    { summary: "One. Two.", tags: ["ai", "learning", "network"] });
});

test("local summaries reject incomplete responses and insufficient distinct tags", async t => {
  let done = false;
  t.mock.method(globalThis, "fetch", async () => Response.json({
    done, done_reason: done ? "stop" : "length",
    message: { content: JSON.stringify({ summary: "Test.", tags: ["A", "a", "a"] }) },
  }));
  await assert.rejects(localSummary("Note"), /Incomplete/);
  done = true;
  await assert.rejects(localSummary("Note"), /Invalid/);
});

test("enrichment skips existing summaries, blank sources and rejects mismatched owners", async () => {
  const job = { itemId: "item", userId: "owner" };
  const item: Item = { id: "item", user_id: "owner", source_type: "text", source_url: null,
    raw_file_ref: null, file_size_bytes: null, title: null, extracted_text: "Note", summary: "Saved",
    tags: [], project_id: null, status: "ready", created_at: "" };
  const read = async () => ({ data: item, error: null });
  const skip = async () => assert.fail("Unexpected model call or write");
  assert.equal(await enrichLocally(job, read, skip, skip), false);
  item.summary = null;
  item.summary_manual = item.tags_manual = true;
  assert.equal(await enrichLocally(job, read, skip, skip), false);
  item.tags_manual = false;
  assert.equal(await enrichLocally(job, read, async (_, _summary, tags) => tags[0] === "new",
    async () => ({summary:"ignored",tags:["new"]})), true);
  item.extracted_text = " ";
  assert.equal(await enrichLocally(job, read, skip, skip), false);
  item.user_id = "other";
  await assert.rejects(enrichLocally(job, read, skip, skip), /Cannot read/);
});
