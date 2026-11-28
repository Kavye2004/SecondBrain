import type { FastifyInstance } from "fastify";
import { createUploadRepository, createUploadStorage } from "../db/pdf-upload.js";
import type { AuthPreHandler } from "../plugins/auth.js";
import { captureFile, type PdfUpload } from "../services/pdf-upload.js";
import { InvalidFileUpload, registerFileUpload } from "./pdf-upload.js";

export const AUDIO_BUCKET = "secondbrain-audio";
const WAV_TYPES = new Set(["audio/wav", "audio/x-wav", "audio/wave", "audio/vnd.wave"]);
const M4A_TYPES = new Set(["audio/mp4", "audio/x-m4a", "audio/m4a"]);
const M4A_BRANDS = new Set(["M4A ", "isom", "mp42", "mp41"]);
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

function isM4a(filename: string): boolean {
  return /\.m4a$/i.test(filename);
}

function validateAudio(upload: PdfUpload): PdfUpload {
  if (!isM4a(upload.filename)) return validateWave(upload);

  // The first box declares the container family. The worker verifies tracks and decodes the clip.
  const { bytes } = upload;
  if (bytes.length >= 16 && bytes.toString("latin1", 4, 8) === "ftyp") {
    const boxSize = bytes.readUInt32BE(0);
    if (boxSize >= 16 && boxSize <= bytes.length && boxSize % 4 === 0 &&
        M4A_BRANDS.has(bytes.toString("latin1", 8, 12))) return upload;
  }
  throw new InvalidFileUpload(415, "The file does not have a supported M4A header.");
}

function captureAudio(upload: PdfUpload, userId: string) {
  const m4a = isM4a(upload.filename);
  return captureFile(upload, userId, "audio", m4a ? "m4a" : "wav", audioRepo,
    createUploadStorage(AUDIO_BUCKET, m4a ? "audio/mp4" : "audio/wav"));
}

export async function audioUploadRoute(
  app: FastifyInstance,
  deps: { authenticate?: AuthPreHandler; capture?: typeof captureAudio } = {},
) {
  registerFileUpload(app, {
    type: "audio",
    label: "audio",
    maxBytes: MAX_AUDIO_BYTES,
    invalidFile: "Choose a WAV or M4A file with a matching audio media type.",
    accepts: (name, mime) =>
      (/\.wav$/i.test(name) && WAV_TYPES.has(mime)) || (isM4a(name) && M4A_TYPES.has(mime)),
    validate: validateAudio,
  }, deps.capture ?? captureAudio, deps.authenticate);
}
