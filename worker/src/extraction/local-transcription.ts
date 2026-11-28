import { execFile } from "node:child_process";
import { open, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { AudioContentError } from "./audio-content-error.js";
import { normalizeM4a } from "./normalize-m4a.js";

const run = promisify(execFile);
const MAX_TRANSCRIPT_BYTES = 32 * 1024;

export { AudioContentError };

export async function transcribeAudio(bytes: Uint8Array, format: "wav" | "m4a" = "wav"): Promise<string> {
  const model = process.env.AUDIO_WHISPER_MODEL;
  if (!model || !isAbsolute(model)) {
    throw new Error("Set AUDIO_WHISPER_MODEL to the absolute path of the local Whisper model.");
  }
  const executable = process.env.AUDIO_WHISPER_PATH || "whisper-cli";
  if (executable !== "whisper-cli" && !isAbsolute(executable)) {
    throw new Error("AUDIO_WHISPER_PATH must be an absolute executable path.");
  }

  const directory = await mkdtemp(join(tmpdir(), "secondbrain-audio-"));
  try {
    const input = join(directory, "input.wav");
    const output = join(directory, "transcript");
    if (format === "m4a") {
      await normalizeM4a(bytes, directory, input);
    } else {
      await writeFile(input, bytes, { mode: 0o600 });
    }
    try {
      await run(executable, ["-m", model, "-f", input, "-l", "en", "-t", "2", "-otxt", "-of", output], {
        cwd: directory,
        env: { PATH: process.env.PATH, LANG: "C" },
        timeout: 90_000,
        killSignal: "SIGKILL",
        maxBuffer: 1024 * 1024,
      });
    } catch (error) {
      const failure = error as NodeJS.ErrnoException & { killed?: boolean };
      if (failure.code === "ENOENT") throw new Error("Install whisper.cpp or set AUDIO_WHISPER_PATH.");
      if (failure.killed) throw new Error("Local transcription exceeded its time or output limit.");
      throw new Error("Local transcription failed. Check the Whisper executable and model.");
    }

    const file = await open(output + ".txt", "r").catch(() => {
      throw new Error("Whisper did not produce a transcript file.");
    });
    try {
      const { size } = await file.stat();
      if (size > MAX_TRANSCRIPT_BYTES) throw new AudioContentError("Transcript exceeds 32 KiB.");
      const text = (await file.readFile("utf8")).trim();
      if (!text) throw new AudioContentError("The audio clip did not produce a transcript.");
      return text;
    } finally {
      await file.close();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
