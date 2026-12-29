import { Busboy } from "@fastify/busboy";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { Buffer } from "node:buffer";

import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";
import { capturePdf, type PdfCaptureResult, type PdfUpload } from "../services/pdf-upload.js";

const MAX_FILE_BYTES = 6 * 1024 * 1024;
const MAX_CONCURRENT_UPLOADS = 4;
const PDF_HEADER = /^%PDF-(?:1\.[0-7]|2\.0)(?:\r|\n)/;
const authenticateRequest = createAuthPreHandler();

class InvalidFileUpload extends Error {
  constructor(readonly status: 400 | 413 | 415, message: string) {
    super(message);
  }
}

interface UploadFormat<T extends PdfUpload> {
  type: "pdf" | "image" | "audio" | "video";
  label: string;
  maxBytes?: number;
  invalidFile: string;
  accepts(filename: string, mime: string): boolean;
  validate(upload: PdfUpload, mime: string): T;
}

function parseFile<T extends PdfUpload>(
  body: Buffer, contentType: string, format: UploadFormat<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const invalidForm = () =>
      new InvalidFileUpload(400, `Send exactly one ${format.label} in the file field.`);
    const fileSize = format.maxBytes === undefined ? MAX_FILE_BYTES : format.maxBytes + 1;
    const limitLabel = format.maxBytes === undefined ? "6 MiB" : `${format.maxBytes} bytes`;
    const tooLarge = () => new InvalidFileUpload(413, `${format.label} files must be at most ${limitLabel}.`);
    let parser: InstanceType<typeof Busboy>;
    try {
      parser = new Busboy({
        headers: { "content-type": contentType },
        preservePath: true,
        limits: { files: 1, fields: 0, parts: 1, fileSize, headerSize: 8_192 },
      });
    } catch {
      reject(invalidForm());
      return;
    }

    let file: { filename: string; mime: string } | undefined;
    const chunks: Buffer[] = [];
    const invalidPart = () => reject(invalidForm());
    parser.on("error", invalidPart);
    parser.on("filesLimit", invalidPart);
    parser.on("fieldsLimit", invalidPart);
    parser.on("partsLimit", invalidPart);
    parser.on("file", (field, stream, name, _encoding, mime) => {
      stream.on("error", invalidPart);
      stream.on("limit", () => reject(tooLarge()));
      if (field !== "file") {
        invalidPart();
      } else if (
        !name || Buffer.byteLength(name) > 255 ||
        /[\x00-\x1f\x7f/\\]/.test(name) || !format.accepts(name, mime)
      ) {
        reject(new InvalidFileUpload(415, format.invalidFile));
      } else {
        file = { filename: name, mime };
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      }
      stream.resume();
    });
    parser.on("finish", () => {
      if (!file) {
        invalidPart();
        return;
      }
      try {
        const bytes = Buffer.concat(chunks);
        if (format.maxBytes !== undefined && bytes.length > format.maxBytes) {
          throw tooLarge();
        }
        resolve(format.validate({ filename: file.filename, bytes }, file.mime));
      } catch (error) {
        reject(error);
      }
    });
    parser.end(body);
  });
}

export async function pdfUploadRoute(
  app: FastifyInstance,
  deps: { authenticate?: AuthPreHandler; capture?: typeof capturePdf } = {},
) {
  registerFileUpload(app, {
    type: "pdf",
    label: "PDF",
    invalidFile: "Choose a .pdf file with the application/pdf media type.",
    accepts: (name, mime) => /\.pdf$/i.test(name) && mime === "application/pdf",
    validate: (upload) => {
      if (!PDF_HEADER.test(upload.bytes.subarray(0, 12).toString("latin1"))) {
        throw new InvalidFileUpload(415, "The file does not have a valid PDF header.");
      }
      return upload;
    },
  }, deps.capture ?? capturePdf, deps.authenticate);
}

export { InvalidFileUpload };

export function registerFileUpload<T extends PdfUpload>(
  app: FastifyInstance,
  format: UploadFormat<T>,
  capture: (upload: T, userId: string) => Promise<PdfCaptureResult>,
  authenticate = authenticateRequest,
) {
  const code = format.type.toUpperCase();
  const pending = new Set<FastifyRequest>();
  const release = async (request: FastifyRequest) => {
    pending.delete(request);
  };

  app.addContentTypeParser("multipart/form-data", { parseAs: "buffer" }, (_request, body, done) => {
    done(null, body);
  });

  app.post<{ Body: Buffer }>(`/items/${format.type}`, {
    onRequest: [authenticate, async (request, reply) => {
      if (pending.size >= MAX_CONCURRENT_UPLOADS) {
        return reply.header("Retry-After", "1").code(429).send({
          error: { code: `${code}_UPLOAD_BUSY`, message: `Too many ${format.label} uploads. Try again shortly.` },
        });
      }
      if (!request.raw.aborted) pending.add(request);
    }],
    onResponse: release,
    onRequestAbort: release,
    bodyLimit: (format.maxBytes ?? MAX_FILE_BYTES) + 64 * 1024,
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const contentType = request.headers["content-type"] ?? "";
    if (!/^multipart\/form-data\s*;/i.test(contentType) || !Buffer.isBuffer(request.body)) {
      return reply.code(415).send({
        error: { code: `${code}_MEDIA_TYPE`, message: "Use multipart/form-data with a file field." },
      });
    }

    let upload: T;
    try {
      upload = await parseFile(request.body, contentType, format);
    } catch (error) {
      if (!(error instanceof InvalidFileUpload)) throw error;
      return reply.code(error.status).send({
        error: { code: `INVALID_${code}_UPLOAD`, message: error.message },
      });
    }

    const result = await capture(upload, request.user!.id);
    if (!result.ok) {
      request.log.error({ itemId: result.itemId, diagnostics: result.diagnostics }, `${format.label} capture failed`);
      const message = result.stage === "storage"
        ? `Could not store the ${format.label}.`
        : `Could not confirm the ${format.label} capture. Check your items before retrying.`;
      return reply.code(503).send({
        error: { code: `${code}_CAPTURE_FAILED`, message },
        item_id: result.itemId,
      });
    }

    if (result.enqueueError) {
      request.log.error({ itemId: result.item.id, error: result.enqueueError }, `${format.label} saved but queue delivery was not confirmed`);
      reply.header("X-Processing-Queue", "unconfirmed");
    }

    return reply.code(201).send(result.item);
  });
}
