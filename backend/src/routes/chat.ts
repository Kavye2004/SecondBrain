import type { FastifyInstance } from "fastify";
import { searchEnabled } from "@second-brain/shared/src/embeddings.mjs";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";
import { resolveBehaviour } from "../services/behaviour.js";
import { askSavedItems, InvalidChatResponse } from "../services/rag-chat.js";

const authenticate = createAuthPreHandler();
const chatEnabled = () => searchEnabled() && process.env.RAG_CHAT_ENABLED === "1";

export async function chatRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler;
  enabled?: typeof chatEnabled;
  ask?: typeof askSavedItems;
} = {}) {
  let active = 0;
  app.post<{ Body: { question: string } }>("/chat", {
    onRequest: deps.authenticate ?? authenticate,
    bodyLimit: 8192,
    schema: {
      body: {
        type: "object",
        additionalProperties: false,
        required: ["question"],
        properties: { question: { type: "string", minLength: 1, maxLength: 1000 } },
      },
    },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!request.body.question.trim()) {
      return reply.code(400).send({ error: { code: "INVALID_QUESTION", message: "Enter a question." } });
    }
    if (!(deps.enabled ?? chatEnabled)()) {
      return reply.code(503).send({ error: { code: "CHAT_DISABLED", message: "Enable semantic search and RAG chat first." } });
    }
    const behaviour = resolveBehaviour(request.body.question);
    if (!behaviour.ok) return reply.code(400).send({ error: behaviour.error });
    if (active >= 2) {
      return reply.header("Retry-After", "2").code(429).send({
        error: { code: "CHAT_BUSY", message: "Local chat is busy. Try again shortly." },
      });
    }

    active++;
    try {
      return await (deps.ask ?? askSavedItems)(request.user!.id, behaviour.message.trim(), behaviour.settings);
    } catch (error) {
      if (error instanceof InvalidChatResponse) {
        return reply.code(502).send({ error: { code: "CHAT_INVALID_ANSWER", message: error.message } });
      }
      return reply.code(503).send({
        error: { code: "CHAT_UNAVAILABLE", message: "Check the search migration and local Ollama models." },
      });
    } finally {
      active--;
    }
  });
}
