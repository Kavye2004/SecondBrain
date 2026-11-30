import type { FastifyInstance } from "fastify";
import { embedText, searchEnabled } from "@second-brain/shared/src/embeddings.mjs";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";

const authenticate = createAuthPreHandler();

async function findItems(userId: string, query: string, limit: number) {
  const vector = await embedText(query, "query");
  const { supabase } = await import("../db/supabase.js");
  const { data, error } = await supabase.rpc("find_items_by_embedding", {
    p_user_id: userId,
    p_embedding: JSON.stringify(vector),
    p_limit: limit,
  });
  if (error) throw new Error("Could not read the search index.");
  return data ?? [];
}

export async function searchRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler;
  enabled?: typeof searchEnabled;
  search?: typeof findItems;
} = {}) {
  app.get<{ Querystring: { q: string; limit?: number } }>("/search", {
    onRequest: deps.authenticate ?? authenticate,
    schema: {
      querystring: {
        type: "object",
        additionalProperties: false,
        required: ["q"],
        properties: {
          q: { type: "string", minLength: 1, maxLength: 300 },
          limit: { type: "integer", minimum: 1, maximum: 20 },
        },
      },
    },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const query = request.query.q.trim();
    if (!query) {
      return reply.code(400).send({ error: { code: "INVALID_QUERY", message: "Enter a search query." } });
    }
    if (!(deps.enabled ?? searchEnabled)()) {
      return reply.code(503).send({ error: { code: "SEARCH_DISABLED", message: "Semantic search is disabled." } });
    }
    try {
      const items = await (deps.search ?? findItems)(request.user!.id, query, request.query.limit ?? 10);
      return { items };
    } catch (error) {
      request.log.warn({ err: error }, "Semantic search unavailable");
      return reply.code(503).send({ error: { code: "SEARCH_UNAVAILABLE", message: "Semantic search is temporarily unavailable." } });
    }
  });
}
