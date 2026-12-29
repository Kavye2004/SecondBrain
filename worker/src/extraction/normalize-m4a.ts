import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { AudioContentError } from "./audio-content-error.js";

const run = promisify(execFile);
const SAMPLE_RATE = 16_000;
const MAX_PCM_BYTES = 120 * SAMPLE_RATE * 2;

async function runMediaTool(tool: "ffprobe" | "ffmpeg", args: string[], directory: string, maxBuffer: number) {
  try {
    const { stdout } = await run(tool, args, {
      cwd: directory,
      env: { PATH: process.env.PATH, LANG: "C" },
      encoding: "buffer",
      timeout: 15_000,
      killSignal: "SIGKILL",
      maxBuffer,
    });
    return stdout;
  } catch (error) {
    const failure = error as NodeJS.ErrnoException & { killed?: boolean };
    if (failure.code === "ENOENT" || failure.code === "EACCES") {
      throw new Error("Install FFmpeg and make sure ffmpeg and ffprobe are on the worker PATH.");
    }
    if (failure.killed || failure.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
      throw new AudioContentError("Media decoding exceeded its time or output limit.");
    }
    throw new AudioContentError("Could not decode the media file.");
  }
}

export function pcmWaveHeader(byteLength: number): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF");
  header.writeUInt32LE(36 + byteLength, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(byteLength, 40);
  return header;
}

export async function normalizeM4a(bytes: Uint8Array, directory: string, destination: string): Promise<void> {
  const input = join(directory, "input.m4a");
  await writeFile(input, bytes, { mode: 0o600 });

  await decodeMedia(input, "m4a", directory, destination);
}

// Web uploads use a private temporary file. CLI previews use the selected path.
export async function decodeMedia(input: string, kind: "m4a" | "video" | "wav",
    directory: string, destination: string) {
  const inputOptions = [
    "-max_alloc", "67108864", "-max_streams", "4", "-protocol_whitelist", "file",
    ...(kind === "wav" ? ["-f", "wav"] :
      ["-enable_drefs", "0", "-use_absolute_path", "0", "-f", "mov"]), "-i", input,
  ];
  const probe = await runMediaTool("ffprobe", [
    "-v", "error", ...inputOptions, "-show_entries", "stream=codec_type,codec_name,duration:stream_disposition=attached_pic:format=duration",
    "-of", "json",
  ], directory, 16 * 1024);
  const { streams, format } = JSON.parse(probe.toString("utf8")) as {
    streams?: Array<{ codec_type: string; codec_name: string; duration?: string; disposition?: { attached_pic?: number } }>;
    format?: { duration?: string };
  };
  if (kind === "m4a" && (streams?.length !== 1 || streams[0]?.codec_type !== "audio" ||
      !["aac", "alac"].includes(streams[0].codec_name))) {
    throw new AudioContentError("M4A must contain a single AAC or Apple Lossless audio track.");
  }

  if (!streams?.some(stream => stream.codec_type === "audio"))
    throw new AudioContentError("This file has no audio track.");
  if (kind === "video" && !streams.some(stream => stream.codec_type === "video" && !stream.disposition?.attached_pic))
    throw new AudioContentError("Expected a video with an audio track.");

  if (kind === "video" && (!(Number(format?.duration) > 0) || Number(format?.duration) > 120 ||
      streams.some(s => Number(s.duration) > 120)))
    throw new AudioContentError("Video must have a known duration of at most 120 seconds.");

  // Read slightly past the limit to detect overlong clips instead of transcribing a truncated clip.
  const pcm = await runMediaTool("ffmpeg", [
    "-nostdin", "-v", "error", "-xerror", "-filter_threads", "1", "-threads:a", "1",
    ...inputOptions, "-map", "0:a:0", "-af",
    kind === "video" ? "aresample=16000:async=1:first_pts=0" : "asetpts=N/SR/TB",
    "-t", "120.1", "-ac", "1", "-ar", String(SAMPLE_RATE), "-c:a", "pcm_s16le",
    "-f", "s16le", "pipe:1",
  ], directory, MAX_PCM_BYTES + 6400);
  if (pcm.length === 0) throw new AudioContentError("File did not contain playable audio.");
  if (pcm.length > MAX_PCM_BYTES) throw new AudioContentError("Audio clips must be at most 120 seconds.");
  await writeFile(destination, Buffer.concat([pcmWaveHeader(pcm.length), pcm]), { mode: 0o600 });
}
