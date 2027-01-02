import {flashcardsRoute} from "./routes/flashcards.js";
import {replyStyleRoute} from "./routes/reply-style.js";
import {workspaceExportRoute} from "./routes/workspace-export.js";
import {duplicateRoute} from "./routes/duplicates.js";
import {metadataRoute} from "./routes/metadata.js";
import {collectionsRoute} from "./routes/collections.js";
import {projectsRoute} from "./routes/projects.js";
import {referenceRoute} from "./routes/references.js";
import { studyRoute } from "./routes/study.js";
import { deleteItemRoute } from "./routes/delete-item.js";
import { accountsRoute } from "./routes/accounts.js";
// Loads the repo-root .env regardless of npm workspace cwd (see config/load-env.ts)
import { loadRootEnv } from "./config/load-env.js";
loadRootEnv();
import Fastify, { type FastifyError } from "fastify";
import { healthRoute } from "./routes/health.js";
import { chatRoute } from "./routes/chat.js";
import { graphRoute } from "./routes/graph.js";
import { relationshipsRoute } from "./routes/relationships.js";
import { itemTitleRoute } from "./routes/item-title.js";
import { searchRoute } from "./routes/search.js";
import { itemsRoute } from "./routes/items.js";
import { videoRoute } from "./routes/video.js";
import { audioUploadRoute } from "./routes/audio-upload.js";
import { imageUploadRoute } from "./routes/image-upload.js";
import { pdfUploadRoute } from "./routes/pdf-upload.js";

const PORT = Number(process.env.PORT ?? 4000);

export function buildServer() {
  const app = Fastify({
    requestTimeout: 60_000,
    logger: true, // pino — CODING_STANDARDS.md: no console.log in committed code
    // Fastify's own default (`@fastify/ajv-compiler`'s default-ajv-options.js)
    // is `removeAdditional: true` — found while adding the "article" capture
    // shape this step (adr/0011-readability-extraction-for-article-capture.md):
    // combined with `additionalProperties: false` on a route schema, ajv
    // silently *strips* unexpected fields from `request.body` rather than
    // rejecting the request, even though `additionalProperties: false` reads
    // like a hard rejection rule. This was already true for the original
    // text-only `POST /items` schema — its own comment ("anything else in
    // the body... is rejected, not silently dropped") was inaccurate the
    // whole time; nothing had ever sent a request that would have exposed
    // it before this step's `oneOf`-based validation needed genuine
    // rejection to work at all (see routes/items.ts). `removeAdditional:
    // false` restores the behavior every existing schema comment in this
    // codebase already assumed: `additionalProperties: false` means 400,
    // not a silent, sanitized 2xx.
    ajv: { customOptions: { removeAdditional: false } },
  });

  // CODING_STANDARDS.md: consistent error shape { error: { code, message } }
  app.setErrorHandler((err: FastifyError, _req, reply) => {
    app.log.error(err);
    const statusCode = err.statusCode ?? 500;
    reply.status(statusCode).send({
      error: {
        code: err.code ?? "INTERNAL_ERROR",
        message: statusCode === 500 ? "Internal server error" : err.message,
      },
    });
  });

  app.setNotFoundHandler((req, reply) => {
    reply.status(404).send({
      error: { code: "NOT_FOUND", message: `Route ${req.method} ${req.url} not found` },
    });
  });

  app.register(healthRoute);
  app.register(accountsRoute);
  app.register(itemsRoute);
  app.register(studyRoute);
  app.register(flashcardsRoute);
  app.register(referenceRoute);
  app.register(projectsRoute);
  app.register(collectionsRoute);
  app.register(metadataRoute);
  app.register(searchRoute);
  app.register(chatRoute);
  app.register(graphRoute);
  app.register(relationshipsRoute);
  app.register(itemTitleRoute);
  app.register(deleteItemRoute);
  app.register(duplicateRoute);
  app.register(workspaceExportRoute);
  app.register(replyStyleRoute);
  app.register(pdfUploadRoute);
  app.register(imageUploadRoute);
  app.register(audioUploadRoute);
  app.register(videoRoute);

  return app;
}

if (process.env.NODE_ENV !== "test") {
  const app = buildServer();
  app.listen({ port: PORT, host: "127.0.0.1" }).catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
}
