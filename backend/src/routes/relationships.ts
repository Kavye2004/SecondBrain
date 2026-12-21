import type { FastifyInstance } from "fastify";
import { searchEnabled } from "@second-brain/shared/src/embeddings.mjs";
import { parseRelations } from "@second-brain/shared/src/relations.mjs";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";

async function load(owner: string): Promise<unknown> {
  const { supabase } = await import("../db/supabase.js");
  const { data, error } = await supabase.rpc("source_relationships", { p_owner: owner });
  if (error) throw new Error("Relationship lookup failed.");
  return data;
}

export async function relationshipsRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler; enabled?: typeof searchEnabled; load?: typeof load;
} = {}) {
  app.get("/chat/sessions/graph/related", {
    onRequest: deps.authenticate ?? createAuthPreHandler(),
    schema: { querystring: { type: "object", properties: {}, additionalProperties: false } },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!(deps.enabled ?? searchEnabled)()) {
      return reply.code(503).send({ error: { code: "SEARCH_DISABLED", message: "Semantic search is off." } });
    }
    try {
      return parseRelations(await (deps.load ?? load)(request.user!.id));
    } catch {
      return reply.code(503).send({ error: { code: "RELATIONS_UNAVAILABLE", message: "Source suggestions unavailable." } });
    }
  });
}
