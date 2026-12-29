import type { FastifyInstance } from "fastify";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";

const files = new Map([
  ["pdf", ["secondbrain-pdfs", "pdf"]],
  ["image", ["secondbrain-images", "png", "jpg"]],
  ["audio", ["secondbrain-audio", "wav", "m4a"]],
  ["video", ["secondbrain-videos", "mp4", "mov"]],
]);

type Row = { file_size_bytes: number | null; source_type: string; raw_file_ref: string | null; status: string };
export async function removeSaved(owner: string, id: string, store: {
  read: (owner: string, id: string) => Promise<Row | null>;
  unlink: (bucket: string, path: string) => Promise<void>;
  erase: (owner: string, id: string, row: Row) => Promise<boolean>;
}) {
  const row = await store.read(owner, id);
  if (!row) return "missing";
  const format = files.get(row.source_type);
  if (!format && !["text", "article"].includes(row.source_type)) return "blocked";
  const path = row.raw_file_ref;
  if (path !== null) {
    if (!format || !format.slice(1).some(ext => path === owner + "/" + id + "." + ext)) return "blocked";
    // Keep the reference for retry if storage fails. Removing an absent object is idempotent.
    await store.unlink(format[0]!, path);
  } else if (format && row.file_size_bytes !== null && row.status === "processing") return "uploading";
  return await store.erase(owner, id, row) ? "deleted" : "missing";
}

async function remove(owner: string, id: string) {
  const { supabase } = await import("../db/supabase.js");
  return removeSaved(owner, id, {
    async read(user, key) {
      const { data, error } = await supabase.from("item").select("source_type,raw_file_ref,status,file_size_bytes")
        .eq("user_id", user).eq("id", key).maybeSingle();
      if (error) throw error;
      return data;
    },
    async unlink(bucket, path) {
      const { error } = await supabase.storage.from(bucket).remove([path]);
      if (error) throw error;
    },
    async erase(user, key, row) {
      const query = supabase.from("item").delete().eq("user_id", user).eq("id", key).eq("source_type", row.source_type);
      const guard = row.raw_file_ref === null ? query.is("raw_file_ref", null) : query.eq("raw_file_ref", row.raw_file_ref);
      const { data, error } = await guard.select("id").maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
}

export async function deleteItemRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler; remove?: typeof remove;
} = {}) {
  app.delete<{ Params: { id: string } }>("/items/:id", {
    onRequest: deps.authenticate ?? createAuthPreHandler(), bodyLimit: 1024,
    schema: { params: { type: "object", required: ["id"], properties: { id: { type: "string", format: "uuid" } } } },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (request.body !== undefined) return reply.code(400).send();
    try {
      const result = await (deps.remove ?? remove)(request.user!.id, request.params.id.toLowerCase());
      if (result === "deleted") return reply.code(204).send();
      if (result === "missing") return reply.code(404).send();
      if (result === "uploading") return reply.code(409).send();
      return reply.code(422).send();
    } catch {
      return reply.code(503).send();
    }
  });
}
