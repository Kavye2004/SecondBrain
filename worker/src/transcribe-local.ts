import { mkdtemp, stat, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { loadRootEnv } from "./config/load-env.js";
import { previewMedia } from "./extraction/local-transcription.js";

async function main() {
  loadRootEnv();
  const adaptiveMode = process.argv[2] === "--adaptive";
  const arg = process.argv[adaptiveMode ? 3 : 2];
  if (!arg || process.argv.length !== (adaptiveMode ? 4 : 3)) throw Error("Pass one local WAV, M4A, MP4 or MOV path.");
  const path = resolve(process.env.INIT_CWD || process.cwd(), arg);
  const ext = extname(path).toLowerCase();
  if (![".mp4", ".mov", ".wav", ".m4a"].includes(ext)) throw Error("Use WAV, M4A, MP4 or MOV.");
  const info = await stat(path).catch(() => null);
  if (!info?.isFile() || !info.size || info.size > 256 * 1024 * 1024)
    throw Error("Choose a readable local file up to 256 MiB.");
  const result = await previewMedia(path, ext === ".wav" ? "wav" : ext === ".m4a" ? "m4a" : "video", adaptiveMode);
  const folder = await mkdtemp(join(dirname(path), "SecondBrain-Transcript-"));
  await writeFile(join(folder, "transcript.txt"), result.text + "\n", { mode: 0o600, flag: "wx" });
  await writeFile(join(folder, "captions.srt"), result.srt + "\n", { mode: 0o600, flag: "wx" });
  if (result.review) {
    await writeFile(join(folder, "review.txt"), result.review + "\n", { mode: 0o600, flag: "wx" });
    console.log(result.review.split("\n")[0]);
  }
  console.log("Local transcript and subtitles saved in", folder);
}
main().catch(error => {
  console.error(error?.code ? "File operation failed. Check file permissions and free space." : error.message);
  process.exitCode = 1;
});
