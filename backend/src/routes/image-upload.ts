import type { FastifyInstance } from "fastify";

import { IMAGE_BUCKET } from "../db/image-upload.js";
import { createUploadRepository, createUploadStorage } from "../db/pdf-upload.js";
import type { AuthPreHandler } from "../plugins/auth.js";
import { captureFile, type PdfUpload } from "../services/pdf-upload.js";
import { InvalidFileUpload, registerFileUpload } from "./pdf-upload.js";

type ImageType = "image/png" | "image/jpeg";
type ImageUpload = PdfUpload & { extension: "png" | "jpg"; mime: ImageType };
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const MAX_IMAGE_PIXELS = 20_000_000;
const MAX_IMAGE_SIDE = 8192;
const imageRepo = createUploadRepository("image");

function pngDimensions(bytes: Buffer): [number, number] | undefined {
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE) ||
      bytes.readUInt32BE(8) !== 13 || bytes.toString("latin1", 12, 16) !== "IHDR") return;
  let offset = 33;
  let hasData = false;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString("latin1", offset + 4, offset + 8);
    offset += 12 + length;
    if (offset > bytes.length || type === "acTL" || type === "IHDR") return;
    if (type === "IDAT" && length > 0) hasData = true;
    if (type === "IEND") {
      if (length === 0 && hasData && offset === bytes.length) {
        return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
      }
      return;
    }
  }
}

function jpegDimensions(bytes: Buffer): [number, number] | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
      bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return;
  let dimensions: [number, number] | undefined;
  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset++] !== 0xff) return;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === undefined || marker === 0xd9 || offset + 2 > bytes.length) return;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) return;
    if (marker === 0xda) return dimensions;
    // Baseline, extended sequential and progressive 8-bit JPEG.
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (dimensions || length < 11 || bytes[offset + 2] !== 8) return;
      const channels = bytes[offset + 7];
      if ((channels !== 1 && channels !== 3) || length !== 8 + 3 * channels) return;
      dimensions = [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)];
    }
    offset += length;
  }
}

function mimeMatches(name: string, mime: string): boolean {
  return mime === "image/png" && /\.png$/i.test(name) ||
    mime === "image/jpeg" && /\.jpe?g$/i.test(name);
}

function validateImage(upload: PdfUpload, mime: string): ImageUpload {
  const isPng = mime === "image/png";
  const dimensions = isPng ? pngDimensions(upload.bytes) : jpegDimensions(upload.bytes);
  if (!dimensions || dimensions.some(side => side < 1)) {
    throw new InvalidFileUpload(415, "Image header does not match a supported PNG or JPEG.");
  }
  const [width, height] = dimensions;
  if (width > MAX_IMAGE_SIDE || height > MAX_IMAGE_SIDE || width * height > MAX_IMAGE_PIXELS) {
    throw new InvalidFileUpload(413, "Images are limited to 20 megapixels and 8192 pixels per side.");
  }
  return {
    ...upload,
    extension: isPng ? "png" : "jpg",
    mime: isPng ? "image/png" : "image/jpeg",
  };
}

function captureImage(upload: ImageUpload, userId: string) {
  return captureFile(
    upload, userId, "image", upload.extension, imageRepo,
    createUploadStorage(IMAGE_BUCKET, upload.mime),
  );
}

export async function imageUploadRoute(
  app: FastifyInstance,
  deps: { authenticate?: AuthPreHandler; capture?: typeof captureImage } = {},
) {
  registerFileUpload(app, {
    type: "image",
    label: "image",
    invalidFile: "Choose a PNG or JPEG with a matching extension and media type.",
    accepts: mimeMatches,
    validate: validateImage,
  }, deps.capture ?? captureImage, deps.authenticate);
}
