import type { FastifyInstance } from "fastify";
import { createUploadRepository, createUploadStorage } from "../db/pdf-upload.js";
import type { AuthPreHandler } from "../plugins/auth.js";
import { captureFile, type PdfUpload } from "../services/pdf-upload.js";
import { InvalidFileUpload, registerFileUpload } from "./pdf-upload.js";

export const AUDIO_BUCKET = "secondbrain-audio";
const MIME_TYPE = "audio/wav";
const WAV_TYPES = new Set([MIME_TYPE, "audio/x-wav", "audio/wave", "audio/vnd.wave"]);
const MAX_AUDIO_BYTES = 1024 * 1024;
const MAX_DATA_BYTES = 30 * 16_000 * 2;
const audioRepo = createUploadRepository("audio");

function validateWave(upload: PdfUpload): PdfUpload {
  const { bytes } = upload;
  const invalid = () => new InvalidFileUpload(415, "Use a 16 kHz mono 16-bit PCM WAV file.");
  if (bytes.length < 44 || bytes.toString("latin1", 0, 4) !== "RIFF" ||
      bytes.readUInt32LE(4) !== bytes.length - 8 || bytes.toString("latin1", 8, 12) !== "WAVE") {
    throw invalid();
  }

  let offset = 12;
  let foundFormat = false;
  let dataSize = 0;
  while (offset + 8 <= bytes.length) {
    const kind = bytes.toString("latin1", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    offset = start + size + (size % 2);
    if (offset > bytes.length) throw invalid();

    if (kind === "fmt ") {
      if (foundFormat || (size !== 16 && size !== 18) ||
          bytes.readUInt16LE(start) !== 1 || bytes.readUInt16LE(start + 2) !== 1 ||
          bytes.readUInt32LE(start + 4) !== 16_000 || bytes.readUInt32LE(start + 8) !== 32_000 ||
          bytes.readUInt16LE(start + 12) !== 2 || bytes.readUInt16LE(start + 14) !== 16 ||
          (size === 18 && bytes.readUInt16LE(start + 16) !== 0)) throw invalid();
      foundFormat = true;
    } else if (kind === "data") {
      if (!foundFormat || dataSize || size === 0 || size % 2 !== 0) throw invalid();
      dataSize = size;
    }
  }

  if (offset !== bytes.length || !dataSize) throw invalid();
  if (dataSize > MAX_DATA_BYTES) throw new InvalidFileUpload(413, "Audio clips must be at most 30 seconds.");
  return upload;
}

function captureAudio(upload: PdfUpload, userId: string) {
  return captureFile(upload, userId, "audio", "wav", audioRepo, createUploadStorage(AUDIO_BUCKET, MIME_TYPE));
}

export async function audioUploadRoute(
  app: FastifyInstance,
  deps: { authenticate?: AuthPreHandler; capture?: typeof captureAudio } = {},
) {
  registerFileUpload(app, {
    type: "audio",
    label: "WAV",
    maxBytes: MAX_AUDIO_BYTES,
    invalidFile: "Choose a .wav file with an audio/wav media type.",
    accepts: (name, mime) => /\.wav$/i.test(name) && WAV_TYPES.has(mime),
    validate: validateWave,
  }, deps.capture ?? captureAudio, deps.authenticate);
}
