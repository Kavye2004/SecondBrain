import assert from "node:assert/strict";
import { test } from "node:test";
import type { BehaviourSettings } from "@second-brain/shared";
import { resolveBehaviour } from "./behaviour.js";

test("ordinary text, quoted commands, code and slash paths stay literal", () => {
  for (const message of [
    "  Explain how /brief works.\n",
    '"/brief" is a command.',
    "```text\n/brief\n```",
    "/usr/local/bin is a path.",
    "/search?q=notes is an endpoint.",
  ]) {
    assert.deepEqual(resolveBehaviour(message), { ok: true, message, settings: {} });
  }
});

test("compatible commands and aliases compose, including equivalent repeats", () => {
  for (const input of [
    "/brief /format bullets Explain pgvector.",
    "/SHORT /fmt BULLETS /brief /format bullets Explain pgvector.",
  ]) {
    assert.deepEqual(resolveBehaviour(input), {
      ok: true, message: "Explain pgvector.", settings: { detail: "brief", format: "bullets" },
    });
  }
});

test("the first newline ends command parsing and preserves message indentation", () => {
  assert.deepEqual(resolveBehaviour("/brief\r\n  /deep is literal here."), {
    ok: true, message: "  /deep is literal here.", settings: { detail: "brief" },
  });
});

test("message settings override only corresponding profile settings", () => {
  const profile: BehaviourSettings = Object.freeze({ detail: "deep", format: "paragraphs" });
  assert.deepEqual(resolveBehaviour("/brief Explain pgvector.", profile), {
    ok: true, message: "Explain pgvector.", settings: { detail: "brief", format: "paragraphs" },
  });
  assert.deepEqual(resolveBehaviour("Explain pgvector.", profile), {
    ok: true, message: "Explain pgvector.", settings: { detail: "deep", format: "paragraphs" },
  });
});

test("invalid commands, parameters, profile settings and empty messages return stable codes", () => {
  for (const [input, code] of [
    ["/unknown Explain.", "UNKNOWN_COMMAND"],
    ["/brief /unknown Explain.", "UNKNOWN_COMMAND"],
    ["/format", "MISSING_PARAMETER"],
    ["/format /brief Explain.", "MISSING_PARAMETER"],
    ["/format\nbullets Explain.", "MISSING_PARAMETER"],
    ["/fmt table Explain.", "INVALID_PARAMETER"],
    ["/brief /detailed Explain.", "CONFLICTING_COMMANDS"],
    ["/fmt paragraphs /format bullets Explain.", "CONFLICTING_COMMANDS"],
    ["/short /fmt bullets", "EMPTY_MESSAGE"],
    ["   \n", "EMPTY_MESSAGE"],
  ]) {
    const result = resolveBehaviour(input);
    assert.equal(result.ok ? "ok" : result.error.code, code, input);
  }
  const result = resolveBehaviour("Explain.", { format: "table" } as unknown as BehaviourSettings);
  assert.equal(result.ok ? "ok" : result.error.code, "INVALID_PROFILE");
});
