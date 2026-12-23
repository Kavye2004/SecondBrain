// Run explicitly from the repository root. Never print the environment.
import fs from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { parse } from "dotenv";

function stop(message) {
  console.error(message);
  process.exit(1);
}
if (!fs.existsSync("worker/src/transcribe-local.ts") || !fs.existsSync(".env") ||
    !fs.lstatSync(".env").isFile()) stop("Run from the repository root with a regular .env file.");
execFileSync("git", ["check-ignore", "-q", ".env"]);
const base = join(homedir(), "Library/Application Support/SecondBrain");
const model = join(base, "models/ggml-small.bin");
const sha = execFileSync("shasum", ["-a", "256", model], { encoding: "utf8" }).split(" ")[0];
if (sha !== "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b")
  stop("Small model checksum failed. No settings changed.");
const path = execFileSync("/bin/sh", ["-c", "command -v whisper-cli"], { encoding: "utf8" }).trim();
if (!path.startsWith("/") || /["\r\n]/.test(model + path)) stop("Check the model and executable paths.");
const desired = { AUDIO_WHISPER_MODEL: model, AUDIO_WHISPER_LANGUAGE: "auto", AUDIO_WHISPER_PATH: path };
const old = fs.readFileSync(".env", "utf8");
const initial = parse(old);
const newline = old.includes("\r\n") ? "\r\n" : "\n";
let next = old;
for (const [key, value] of Object.entries(desired)) {
  const re = new RegExp('^[ \\t]*(?:export[ \\t]+)?' + key + '[ \\t]*=[^\\r\\n]*', 'gm');
  const matches = next.match(re) || [];
  if (matches.length > 1 || (matches.length === 0 && key in initial)) stop("Review duplicate or unusual model settings first.");
  const line = key + '="' + value + '"';
  if (matches.length) next = next.replace(re, () => line);
  else next += (next && !next.endsWith("\n") ? newline : "") + line + newline;
}
const actual = parse(next), expected = { ...initial, ...desired };
for (const key of new Set([...Object.keys(actual), ...Object.keys(expected)]))
  if (actual[key] !== expected[key]) stop("Could not preserve existing configuration. No settings changed.");
if (next !== old) {
  const backup = fs.mkdtempSync(join(base, "settings-backup-"));
  fs.writeFileSync(join(backup, ".env"), old, { mode: 0o600, flag: "wx" });
  const tmp = ".env.speech-" + process.pid;
  fs.writeFileSync(tmp, next, { mode: 0o600, flag: "wx" });
  if (fs.readFileSync(".env", "utf8") !== old) {
    fs.unlinkSync(tmp);
    stop("Settings changed during update. Run again.");
  }
  fs.renameSync(tmp, ".env");
  console.log("Private backup:", backup);
}
console.log("Small + auto configured. Restart the worker in a fresh terminal without conflicting exports.");
