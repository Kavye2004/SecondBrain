#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
node --input-type=module <<'NODE'
import fs from "node:fs";
import {join} from "node:path";
import {homedir} from "node:os";
import {parse} from "dotenv";
const fail = msg => { console.error(msg); process.exit(1); };
const dir = join(homedir(),"Library/Application Support/SecondBrain/models");
const file = join(dir,"ggml-base.en.bin");
if (!fs.existsSync(file) || !fs.lstatSync(file).isFile()) fail("No regular base.en model found.");
const envFile = fs.readFileSync(".env","utf8");
const env = parse(envFile);
const choices = [process.env.AUDIO_WHISPER_MODEL, env.AUDIO_WHISPER_MODEL].filter(Boolean);
if (/^\s*(?:export\s+)?AUDIO_WHISPER_MODEL\s*=.*ggml-base\.en\.bin/m.test(envFile))
  fail("Base English is referenced in .env. Keep it.");
if (!choices.length || choices.some(x => !fs.existsSync(x) || fs.realpathSync(x) === fs.realpathSync(file)))
  fail("Check your .env and shell model paths. Keep base.en for now.");
const small=join(dir,"ggml-small.bin");
if (!fs.existsSync(small) || fs.statSync(small).size < 450000000) fail("Keep base.en until Small is available.");
const trash=join(homedir(),".Trash");
if (!fs.statSync(trash).isDirectory()) fail("Trash not accessible.");
const dest=join(trash,"SecondBrain-"+Date.now()+"-ggml-base.en.bin");
if (fs.existsSync(dest)) fail("Destination exists.");
fs.renameSync(file,dest);
console.log("Moved base.en to Trash. Restore by moving it back and renaming it ggml-base.en.bin.");
NODE
