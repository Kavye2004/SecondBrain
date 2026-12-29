import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepareWave, previewMedia, transcribeAudio, whisperOptions } from "./local-transcription.js";
import { decodeMedia } from "./normalize-m4a.js";

function sample(value: number) {
  const b = Buffer.alloc(46);
  b.write("RIFF"); b.writeUInt32LE(38, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(16000, 24);
  b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(2, 40); b.writeInt16LE(value, 44);
  return b;
}

test("English default, explicit Hindi and auto detection with a multilingual model", () => {
  const env = { AUDIO_WHISPER_MODEL: "/models/ggml-base.bin" };
  assert.equal(whisperOptions(env).language, "en");
  for (const language of ["hi", "auto", "en"]) {
    assert.equal(whisperOptions({ ...env, AUDIO_WHISPER_LANGUAGE: language }).language, language);
  }
  assert.throws(() => whisperOptions({ AUDIO_WHISPER_MODEL: "/m/base.en-q5_0.bin",
    AUDIO_WHISPER_LANGUAGE: "auto" }), /multilingual/);
  assert.throws(() => whisperOptions({ ...env, AUDIO_WHISPER_LANGUAGE: "--bad" }), /language/);
});

test("quiet PCM gets bounded gain and loud peaks stay unchanged", () => {
  for (const [input, output] of [[-100, -400], [10000, 20000], [-32768, -32768], [30000, 30000]]) {
    assert.deepEqual(prepareWave(sample(input)), sample(output));
  }
  assert.throws(() => prepareWave(sample(0)), /silence/);
  assert.throws(() => prepareWave(sample(1).subarray(0, 45)), /Incomplete/);
});

test("FFmpeg bounds decoded duration and rejects missing tracks", async t => {
  for (const bin of ["ffmpeg", "ffprobe"]) {
    try { execFileSync(bin, ["-version"]); } catch { return t.skip("requires FFmpeg"); }
  }
  const dir = await mkdtemp(join(tmpdir(), "sb-media-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const wav = join(dir, "decoded.wav");
  const audio = join(dir, "clip.m4a");
  const video = join(dir, "sample.mp4");
  const ff = (...args: string[]) => execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", ...args]);
  const silence = ["-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono"];
  for (const seconds of [45, 120, 121]) {
    ff(...silence, "-t", String(seconds), "-c:a", "alac", audio);
    const result = decodeMedia(audio, "m4a", dir, wav);
    if (seconds > 120) await assert.rejects(result, /120 seconds/);
    else {
      await result;
      const bytes = await readFile(wav);
      assert.equal(bytes.length, 44 + seconds * 32000);
      assert.throws(() => prepareWave(bytes), /silence/);
    }
  }
  const frames = ["-f", "lavfi", "-i", "color=black:size=32x32:rate=1"];
  ff(...frames, "-t", "1", "-c:v", "mpeg4", video);
  await assert.rejects(decodeMedia(video, "video", dir, wav), /no audio/);
  ff(...frames, ...silence, "-t", "1", "-c:v", "mpeg4", "-c:a", "aac", video);
  await decodeMedia(video, "video", dir, wav);
  await assert.rejects(decodeMedia(video, "m4a", dir, wav), /single AAC/);
  ff(...frames, "-t", "1", ...silence, "-t", "121", "-c:v", "mpeg4", "-c:a", "aac", video);
  await assert.rejects(decodeMedia(video, "video", dir, wav), /120 seconds/);
});

test("worker and preview use local Whisper, preserve input and reject placeholder text", async t => {
  if (process.platform === "win32") return t.skip("POSIX executable fixture");
  const dir = await mkdtemp(join(tmpdir(), "sb-recognizer-"));
  const file = join(dir, "fixture.wav");
  const cli = join(dir, "test cli");
  const env = { AUDIO_WHISPER_MODEL: file, AUDIO_WHISPER_PATH: cli, AUDIO_WHISPER_LANGUAGE: "hi" };
  const saved = { ...process.env };
  t.after(async () => {
    for (const key of Object.keys(env)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    await rm(dir, { recursive: true, force: true });
  });
  Object.assign(process.env, env);
  await writeFile(file, sample(1000));
  await writeFile(cli, `#!/usr/bin/env node
const fs = require("node:fs"), args = process.argv;
const out = args[args.indexOf("-of")+1];
if (args[args.indexOf("-l")+1] !== "hi") process.exit(2);
fs.writeFileSync(out+".txt","नमस्ते");
if (args.includes("-osrt")) fs.writeFileSync(out+".srt","1\\n00:00:00,000 --> 00:00:00,001\\nनमस्ते");
`, { mode: 0o700 });
  assert.equal(await transcribeAudio(sample(1000)), "नमस्ते");
  let media = true;
  try { for (const tool of ["ffmpeg", "ffprobe"]) execFileSync(tool, ["-version"]); }
  catch { media = false; }
  if (media) {
    const result = await previewMedia(file, "wav");
    assert.match(result.srt, /नमस्ते/);
    assert.deepEqual(await readFile(file), sample(1000));
  }
  await writeFile(cli, (await readFile(cli, "utf8")).replaceAll("नमस्ते", "[BLANK_AUDIO]"));
  await assert.rejects(transcribeAudio(sample(1000)), /silence markers/);
});
