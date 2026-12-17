import type { FastifyInstance } from "fastify";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";

async function loadGraph(owner: string, offset: number) {
  const { supabase } = await import("../db/supabase.js");
  const { data, error } = await supabase.rpc("citation_graph", { p_owner: owner, p_offset: offset });
  if (error || !Array.isArray(data)) throw new Error("Map unavailable");
  return data;
}

export async function graphRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler; load?: typeof loadGraph;
} = {}) {
  app.get<{ Querystring: { offset?: number } }>("/chat/sessions/graph", {
    onRequest: deps.authenticate ?? createAuthPreHandler(),
    schema: { querystring: { type: "object", additionalProperties: false,
      properties: { offset: { type: "integer", minimum: 0, maximum: 2147483597 } } } },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    try {
      return { graph: await (deps.load ?? loadGraph)(request.user!.id, request.query.offset ?? 0) };
    } catch {
      return reply.code(503).send({ error: { code: "GRAPH_UNAVAILABLE", message: "Map unavailable." } });
    }
  });
}
