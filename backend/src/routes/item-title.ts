import type { FastifyInstance } from "fastify";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";

async function rename(owner: string, id: string, title: string | null) {
  const { supabase } = await import("../db/supabase.js");
  const { data, error } = await supabase.from("item").update({ custom_title: title })
    .eq("user_id", owner).eq("id", id).select("id").maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function itemTitleRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler; update?: typeof rename;
} = {}) {
  app.patch<{ Params: { id: string }; Body: { title: string | null } }>("/items/:id/title", {
    onRequest: deps.authenticate ?? createAuthPreHandler(), bodyLimit: 2048,
    schema: {
      params: { type: "object", required: ["id"], properties: { id: { type: "string", format: "uuid" } } },
      body: { type: "object", required: ["title"], additionalProperties: false,
        properties: { title: { type: ["string", "null"], maxLength: 120 } } },
    },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const title = request.body.title;
    if (title !== null && (!title.trim() || /\p{Cc}/u.test(title)))
      return reply.code(400).send({ error: { code: "INVALID_TITLE" } });
    const value = title?.trim() ?? null;
    try {
      if (!await (deps.update ?? rename)(request.user!.id, request.params.id, value))
        return reply.code(404).send({ error: { code: "ITEM_UNAVAILABLE" } });
      return { title: value };
    } catch {
      return reply.code(503).send({ error: { code: "TITLE_UNAVAILABLE" } });
    }
  });
}
