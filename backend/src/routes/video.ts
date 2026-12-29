import type { FastifyInstance } from "fastify";
import { createUploadRepository, createUploadStorage } from "../db/pdf-upload.js";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";
import { captureFile, type PdfUpload } from "../services/pdf-upload.js";
import { InvalidFileUpload, registerFileUpload } from "./pdf-upload.js";

const bucket = "secondbrain-videos";
const repo = createUploadRepository("video");
const limit = 16 * 1024 * 1024;

function capture(upload: PdfUpload, owner: string) {
  const mov = /\.mov$/i.test(upload.filename);
  return captureFile(upload, owner, "video", mov ? "mov" : "mp4", repo,
    createUploadStorage(bucket, mov ? "video/quicktime" : "video/mp4"));
}

async function lookup(id: string, owner: string) {
  const { supabase } = await import("../db/supabase.js");
  const { data, error } = await supabase.from("item").select("raw_file_ref,file_size_bytes")
    .eq("id", id).eq("user_id", owner).eq("source_type", "video").eq("status", "ready").maybeSingle();
  if (error) throw Error("Video lookup failed");
  return data;
}

async function stream(path: string, range?: string) {
  const { supabase } = await import("../db/supabase.js");
  const { data } = await supabase.storage.getBucket(bucket);
  if (data?.public !== false) throw Error("Private storage required");
  const signed = await supabase.storage.from(bucket).createSignedUrl(path, 60);
  if (!signed.data) throw Error("Video unavailable");
  // Keep the temporary URL server-side. Each seek goes through owner checks.
  return fetch(signed.data.signedUrl, {
    headers: range ? { Range: range } : {}, redirect: "error", cache: "no-store",
    signal: AbortSignal.timeout(90000),
  });
}

export async function videoRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler; capture?: typeof capture; lookup?: typeof lookup; stream?: typeof stream;
} = {}) {
  const authenticate = deps.authenticate ?? createAuthPreHandler();
  registerFileUpload(app, {
    type: "video", label: "video", maxBytes: limit,
    invalidFile: "Choose an MP4 or MOV with a matching video type.",
    accepts: (name, mime) => (/\.mp4$/i.test(name) && mime === "video/mp4") ||
      (/\.mov$/i.test(name) && mime === "video/quicktime"),
    validate(upload) {
      const b = upload.bytes;
      const size = b.length >= 16 ? b.readUInt32BE(0) : 0;
      if (size < 16 || size > b.length || size % 4 || b.toString("latin1", 4, 8) !== "ftyp" ||
          !/^(isom|iso[2-9]|mp4[12]|avc1|M4V |qt  |MSNV|dash)$/.test(b.toString("latin1", 8, 12)))
        throw new InvalidFileUpload(415, "Unsupported MP4 or MOV header.");
      return upload;
    },
  }, deps.capture ?? capture, authenticate);

  app.get<{Params: {id: string}}>("/items/video/:id", { preHandler: authenticate }, async (req, reply) => {
    reply.header("Cache-Control", "private, no-store").header("X-Content-Type-Options", "nosniff")
      .header("Cross-Origin-Resource-Policy", "same-origin");
    const { id } = req.params;
    const owner = req.user!.id;
    if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) return reply.code(404).send();
    try {
      const row = await (deps.lookup ?? lookup)(id, owner);
      const path = row?.raw_file_ref;
      const size = row?.file_size_bytes;
      const prefix = owner + "/" + id;
      if (!row || (path !== prefix + ".mp4" && path !== prefix + ".mov") ||
        !Number.isInteger(size) || size < 1 || size > limit) return reply.code(404).send();
      const range = req.headers.range;
      if (range !== undefined && !/^bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})$/.test(range))
        return reply.code(416).header("Content-Range", "bytes */" + size).send();
      const response = await (deps.stream ?? stream)(path, range);
      if (response.status === 416) {
        await response.body?.cancel();
        return reply.code(416).header("Content-Range", "bytes */" + size).send();
      }
      const contentRange = response.headers.get("content-range");
      const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(contentRange ?? "");
      const length = Number(response.headers.get("content-length"));
      if (!response.body || !(response.status === 200 && length === size ||
        response.status === 206 && match && Number(match[3]) === size && Number(match[2]) < size &&
        length > 0 && Number(match[2]) - Number(match[1]) + 1 === length)) {
        await response.body?.cancel();
        return reply.code(502).send();
      }
      if (response.status === 206) reply.header("Content-Range", contentRange!);
      reply.header("Accept-Ranges", "bytes").header("Content-Length", length)
        .type(path.endsWith(".mov") ? "video/quicktime" : "video/mp4");
      return reply.code(response.status).send(response.body);
    } catch { return reply.code(503).send(); }
  });
}
