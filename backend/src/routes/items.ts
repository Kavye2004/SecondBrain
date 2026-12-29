import { catalogRoutes } from "./catalog.js";
import type { FastifyInstance } from "fastify";
import type { CreateItemInput } from "@second-brain/shared";
import { createItem, listItems } from "../services/items.js";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";

// Module-level, not created fresh per request: `createAuthPreHandler()`
// with no arguments just wires up the real `authenticateRequest` once.
// Production registration (index.ts's `app.register(itemsRoute)`, no
// options) always gets this. Tests override it via `deps.authenticate`.
const defaultAuthenticate = createAuthPreHandler();

// Two request shapes as of this step (shared/src/types/item.ts;
// adr/0011-readability-extraction-for-article-capture.md): a "text"
// capture (unchanged since Phase 0) and an "article" (URL) capture —
// FR-1/FR-7. `oneOf` — not a flat property list — so a request must match
// exactly one shape: each branch's own `additionalProperties: false`
// means sending `source_url` alongside `source_type: "text"` (or `text`
// alongside `source_type: "article"`) matches neither branch and is
// rejected, the same strictness the original text-only schema already
// had for any unexpected field. PDF uses the separate multipart route.
const textItemBodySchema = {
  type: "object",
  required: ["source_type", "text"],
  additionalProperties: false,
  properties: {
    source_type: { const: "text" },
    text: { type: "string", minLength: 1 },
  },
} as const;

// `source_url` is checked for well-formedness (http/https only) by the
// worker's extraction stage (worker/src/extraction/article-extractor.ts),
// not here — deliberately: a malformed or unreachable URL is a processing
// *failure* (item created, then marked "failed" once the worker actually
// tries it), the same NFR (PRD Section 9: "should not lose the raw
// captured item — it should be retryable, not silently dropped") that
// already governs every other processing failure in this pipeline. This
// schema only checks that *something* was sent — `minLength: 1`, no
// `format: "uri"` (Fastify's default ajv instance doesn't ship format
// validation, and adding a plugin for one field is more machinery than
// this needs when the real check has to live in the worker regardless).
const articleItemBodySchema = {
  type: "object",
  required: ["source_type", "source_url"],
  additionalProperties: false,
  properties: {
    source_type: { const: "article" },
    source_url: { type: "string", minLength: 1 },
  },
} as const;

const createItemBodySchema = {
  oneOf: [textItemBodySchema, articleItemBodySchema],
} as const;

// Injectable service functions, defaulting to the real ones. Fastify passes
// its second plugin argument through from `app.register(itemsRoute, opts)`;
// index.ts calls `app.register(itemsRoute)` with no options, so production
// always gets the real `createItem`/`listItems` (which in turn default to
// the real, Supabase-backed repository — see services/items.ts). Tests can
// register with fakes instead, exercising schema validation and
// status/response mapping without a live database.
export interface ItemsRouteDeps {
  createItem: typeof createItem;
  listItems: typeof listItems;
  authenticate: AuthPreHandler;
}

export async function itemsRoute(
  app: FastifyInstance,
  deps: Partial<ItemsRouteDeps> = {}
) {
  const create = deps.createItem ?? createItem;
  const list = deps.listItems ?? listItems;
  const authenticate = deps.authenticate ?? defaultAuthenticate;
  catalogRoutes(app, authenticate);

  app.post<{ Body: CreateItemInput }>(
    "/items",
    { schema: { body: createItemBodySchema }, preHandler: authenticate },
    async (request, reply) => {
      // Non-null assertion is safe here: `authenticate` either sets
      // `request.user` and lets the handler run, or replies 401 itself and
      // returns before Fastify ever invokes this handler (see
      // plugins/auth.ts). There is no path to this line with `user` unset.
      const result = await create(request.body, request.user!.id);

      if (!result.ok) {
        // CODING_STANDARDS.md Error Handling Rules: never swallow an
        // error silently — logged with full context, user gets a generic
        // message (the DB error string may contain internal detail).
        request.log.error({ err: result.error }, "Failed to create item");
        return reply.code(500).send({
          error: { code: "DB_ERROR", message: "Failed to create item." },
        });
      }

      if (result.enqueueError) {
        // The item itself was created fine (see services/items.ts's
        // reasoning) — only the processing job failed to enqueue. Still a
        // 201, still the created item; this is visibility for the
        // developer, not a client-facing failure.
        request.log.error(
          { err: result.enqueueError, itemId: result.item.id },
          "Item created but failed to enqueue for processing"
        );
      }

      return reply.code(201).send(result.item);
    }
  );

  app.get(
    "/items",
    { preHandler: authenticate },
    async (request, reply) => {
      const result = await list(request.user!.id);

      if (!result.ok) {
        request.log.error({ err: result.error }, "Failed to list items");
        return reply.code(500).send({
          error: { code: "DB_ERROR", message: "Failed to list items." },
        });
      }

      return reply.send(result.items);
    }
  );
}
