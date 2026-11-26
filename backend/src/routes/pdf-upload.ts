import { Busboy } from "@fastify/busboy";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { Buffer } from "node:buffer";

import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";
import { capturePdf, type PdfUpload } from "../services/pdf-upload.js";

const MAX_FILE_BYTES = 6 * 1024 * 1024;
const MAX_BODY_BYTES = MAX_FILE_BYTES + 64 * 1024;
const MAX_CONCURRENT_UPLOADS = 4;
const PDF_HEADER = /^%PDF-(?:1\.[0-7]|2\.0)(?:\r|\n)/;
const authenticateRequest = createAuthPreHandler();

class InvalidPdfUpload extends Error {
  constructor(readonly status: 400 | 413 | 415, message: string) {
    super(message);
  }
}

function parsePdf(body: Buffer, contentType: string): Promise<PdfUpload> {
  return new Promise((resolve, reject) => {
    const invalidForm = () =>
      new InvalidPdfUpload(400, "Send exactly one PDF in the file field.");
    let parser: InstanceType<typeof Busboy>;
    try {
      parser = new Busboy({
        headers: { "content-type": contentType },
        preservePath: true,
        limits: { files: 1, fields: 0, parts: 1, fileSize: MAX_FILE_BYTES, headerSize: 8_192 },
      });
    } catch {
      reject(invalidForm());
      return;
    }

    let filename: string | undefined;
    const chunks: Buffer[] = [];
    const invalidPart = () => reject(invalidForm());
    parser.on("error", invalidPart);
    parser.on("filesLimit", invalidPart);
    parser.on("fieldsLimit", invalidPart);
    parser.on("partsLimit", invalidPart);
    parser.on("file", (field, stream, name, _encoding, mime) => {
      stream.on("error", invalidPart);
      stream.on("limit", () =>
        reject(new InvalidPdfUpload(413, "PDF files must be at most 6 MiB."))
      );
      if (field !== "file") {
        invalidPart();
      } else if (
        !name || !/\.pdf$/i.test(name) || Buffer.byteLength(name) > 255 ||
        /[\x00-\x1f\x7f/\\]/.test(name) || mime !== "application/pdf"
      ) {
        reject(new InvalidPdfUpload(415, "Choose a .pdf file with the application/pdf media type."));
      } else {
        filename = name;
        stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      }
      stream.resume();
    });
    parser.on("finish", () => {
      if (!filename) {
        invalidPart();
        return;
      }
      const bytes = Buffer.concat(chunks);
      if (!PDF_HEADER.test(bytes.subarray(0, 12).toString("latin1"))) {
        reject(new InvalidPdfUpload(415, "The file does not have a valid PDF header."));
        return;
      }
      resolve({ filename, bytes });
    });
    parser.end(body);
  });
}

export async function pdfUploadRoute(
  app: FastifyInstance,
  deps: { authenticate?: AuthPreHandler; capture?: typeof capturePdf } = {},
) {
  const authenticate = deps.authenticate ?? authenticateRequest;
  const capture = deps.capture ?? capturePdf;
  const pending = new Set<FastifyRequest>();
  const release = async (request: FastifyRequest) => {
    pending.delete(request);
  };

  app.addContentTypeParser("multipart/form-data", { parseAs: "buffer" }, (_request, body, done) => {
    done(null, body);
  });

  app.post<{ Body: Buffer }>("/items/pdf", {
    onRequest: [authenticate, async (request, reply) => {
      if (pending.size >= MAX_CONCURRENT_UPLOADS) {
        return reply.header("Retry-After", "1").code(429).send({
          error: { code: "PDF_UPLOAD_BUSY", message: "Too many PDF uploads. Try again shortly." },
        });
      }
      if (!request.raw.aborted) pending.add(request);
    }],
    onResponse: release,
    onRequestAbort: release,
    bodyLimit: MAX_BODY_BYTES,
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const contentType = request.headers["content-type"] ?? "";
    if (!/^multipart\/form-data\s*;/i.test(contentType) || !Buffer.isBuffer(request.body)) {
      return reply.code(415).send({
        error: { code: "PDF_MEDIA_TYPE", message: "Use multipart/form-data with a file field." },
      });
    }

    let upload: PdfUpload;
    try {
      upload = await parsePdf(request.body, contentType);
    } catch (error) {
      if (!(error instanceof InvalidPdfUpload)) throw error;
      return reply.code(error.status).send({
        error: { code: "INVALID_PDF_UPLOAD", message: error.message },
      });
    }

    const result = await capture(upload, request.user!.id);
    if (!result.ok) {
      request.log.error({ itemId: result.itemId, diagnostics: result.diagnostics }, "PDF capture failed");
      const message = result.stage === "storage"
        ? "Could not store the PDF."
        : "Could not confirm the PDF capture. Check your items before retrying.";
      return reply.code(503).send({
        error: { code: "PDF_CAPTURE_FAILED", message },
        item_id: result.itemId,
      });
    }

    if (result.enqueueError) {
      request.log.error({ itemId: result.item.id, error: result.enqueueError }, "PDF saved but queue delivery was not confirmed");
      reply.header("X-Processing-Queue", "unconfirmed");
    }

    return reply.code(201).send(result.item);
  });
}
