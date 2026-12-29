import { adaptive } from "./adaptive.js";
import { execFile } from "node:child_process";
import { access, open, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { AudioContentError } from "./audio-content-error.js";
import { decodeMedia, normalizeM4a } from "./normalize-m4a.js";

const run = promisify(execFile);
export { AudioContentError };

export function whisperOptions(env: NodeJS.ProcessEnv) {
  const model = env.AUDIO_WHISPER_MODEL;
  if (!model || !isAbsolute(model)) throw Error("Set AUDIO_WHISPER_MODEL to an absolute local model path.");
  const executable = env.AUDIO_WHISPER_PATH || "whisper-cli";
  if (executable !== "whisper-cli" && !isAbsolute(executable))
    throw Error("AUDIO_WHISPER_PATH must be an absolute executable path.");
  const language = env.AUDIO_WHISPER_LANGUAGE?.trim().toLowerCase() || "en";
  if (!/^(auto|[a-z]{2,3})$/.test(language))
    throw Error("Use a Whisper language code or auto for AUDIO_WHISPER_LANGUAGE.");
  if (language !== "en" && /\.en(?:[-.]|$)/i.test(basename(model)))
    throw Error("Use a multilingual model for auto or non-English speech, or set AUDIO_WHISPER_LANGUAGE=en.");
  return { model, executable, language };
}

// Inspect only PCM samples. Header bytes and optional WAV metadata are not sound.
export function prepareWave(wave: Buffer) {
  if (wave.toString("ascii", 0, 4) !== "RIFF" || wave.toString("ascii", 8, 12) !== "WAVE")
    throw new AudioContentError("Invalid WAV header.");
  let start = 0, end = 0, valid = false;
  for (let i = 12; i + 8 <= wave.length;) {
    const kind = wave.toString("ascii", i, i + 4);
    const size = wave.readUInt32LE(i + 4);
    i += 8;
    if (i + size > wave.length) throw new AudioContentError("Incomplete WAV chunk.");
    if (kind === "fmt ") valid = size >= 16 && wave.readUInt16LE(i) === 1 &&
      wave.readUInt16LE(i + 2) === 1 && wave.readUInt32LE(i + 4) === 16000 &&
      wave.readUInt16LE(i + 14) === 16;
    if (kind === "data") {
      if (!valid || start || size % 2) throw new AudioContentError("Invalid PCM data.");
      start = i;
      end = i + size;
    }
    i += size + (size % 2);
  }
  if (!start || start === end) throw new AudioContentError("Missing audio samples.");
  let peak = 0;
  for (let i = start; i < end; i += 2) peak = Math.max(peak, Math.abs(wave.readInt16LE(i)));
  if (!peak) throw new AudioContentError("The recording contains only digital silence.");
  // Bound the gain to avoid excessive amplification of background noise.
  const gain = Math.min(4, 20000 / peak);
  if (gain > 1) {
    for (let i = start; i < end; i += 2) wave.writeInt16LE(Math.round(wave.readInt16LE(i) * gain), i);
  }
  return wave;
}

async function readOutput(path: string, limit: number) {
  const file = await open(path, "r").catch(() => { throw Error("Whisper output missing. Check whisper-cli support."); });
  try {
    if ((await file.stat()).size > limit) throw new AudioContentError("Whisper output exceeds the size limit.");
    const text = (await file.readFile("utf8")).trim();
    if (!text) throw new AudioContentError("No speech transcript was produced.");
    return text;
  } finally { await file.close(); }
}

type Source = { bytes: Uint8Array; kind: "wav" | "m4a" | "video" } | { path: string; kind: "video" | "wav" | "m4a" };
async function recognize(source: Source, subtitles: boolean, adaptiveMode = false) {
  const { model, executable, language } = whisperOptions(process.env);
  await access(model).catch(() => { throw Error("Check the local AUDIO_WHISPER_MODEL file."); });
  const directory = await mkdtemp(join(tmpdir(), "secondbrain-audio-"));
  try {
    const input = join(directory, "input.wav");
    let pass = 0;
    if ("path" in source) await decodeMedia(source.path, source.kind, directory, input);
    else if (source.kind === "video") {
      const video = join(directory, "clip.mov");
      await writeFile(video, source.bytes, { mode: 0o600 });
      await decodeMedia(video, "video", directory, input);
    }
    else if (source.kind === "m4a") await normalizeM4a(source.bytes, directory, input);
    else await writeFile(input, source.bytes, { mode: 0o600 });
    const wave = prepareWave(await readFile(input));
    async function decode(chunk: Buffer, subtitles: boolean) {
      const output = join(directory, "transcript-" + pass++);
      await writeFile(input, chunk, { mode: 0o600 });
      try {
        await run(executable, ["-m", model, "-f", input, "-l", language, "-t", "2",
          "-otxt", ...(subtitles ? ["-osrt"] : []), "-of", output], {
          cwd: directory, env: { PATH: process.env.PATH, LANG: "C" },
          timeout: chunk.length > 1024 * 1024 ? 360_000 : 90_000,
          killSignal: "SIGKILL", maxBuffer: 1024 * 1024,
        });
      } catch (error) {
        const failure = error as NodeJS.ErrnoException & { killed?: boolean };
        if (failure.code === "ENOENT") throw Error("Install whisper.cpp or set AUDIO_WHISPER_PATH.");
        if (failure.killed) throw Error("Local transcription exceeded its time or output limit.");
        throw Error("Local transcription failed. Check the executable, model and language.");
      }
      const text = await readOutput(output + ".txt", 32 * 1024);
      if (/^(?:\s*(?:\[BLANK_AUDIO\]|\[silence\]|\(silence\)))+$/i.test(text))
        throw new AudioContentError("Whisper returned only silence markers.");
      const srt = subtitles ? await readOutput(output + ".srt", 256 * 1024) : "";
      if (subtitles && !/\d\d:\d\d:\d\d,\d{3} --> \d\d:\d\d:\d\d,\d{3}/.test(srt))
        throw Error("Whisper returned invalid subtitles.");
      return { text, srt, review: "" };
    }
    if (adaptiveMode && "path" in source) {
      const result = await adaptive(wave, async chunk => (await decode(chunk, false)).text);
      if (result) return result;
      return { ...await decode(wave, true), review: "No reliable pause grouping. Used full-file Whisper timestamps." };
    }
    return await decode(wave, subtitles);
  } finally { await rm(directory, { recursive: true, force: true }); }
}

export async function transcribeAudio(bytes: Uint8Array, kind: "wav" | "m4a" = "wav"): Promise<string> {
  return (await recognize({ bytes, kind }, false)).text;
}

export function previewMedia(path: string, kind: "video" | "wav" | "m4a", adaptiveMode = false) {
  return recognize({ path, kind }, true, adaptiveMode);
}

export function parseCues(srt: string) {
  const time = (v: string) => Number(v.slice(3, 5)) * 60 + Number(v.slice(6).replace(",", "."));
  let last = -1;
  const cues = srt.trim().split(/\r?\n[ \t]*\r?\n+/).map(block => {
    const [, stamp, ...lines] = block.split(/\r?\n/);
    const match = /^(00:[0-5]\d:[0-5]\d,\d{3}) --> (00:[0-5]\d:[0-5]\d,\d{3})$/.exec(stamp?.trim() ?? "");
    if (!match) throw new AudioContentError("Invalid video timestamps.");
    const start = time(match[1]);
    const end = Math.min(120, time(match[2]));
    const text = lines.join(" ").trim();
    if (start < last || end <= start || !text) throw new AudioContentError("Invalid video caption.");
    last = start;
    return { start, end, text };
  });
  if (cues.length > 1000) throw new AudioContentError("Too many video captions.");
  return cues;
}

export async function transcribeVideo(bytes: Uint8Array) {
  const { text, srt } = await recognize({ bytes, kind: "video" }, true);
  return { extracted_text: text, video_cues: parseCues(srt) };
}
