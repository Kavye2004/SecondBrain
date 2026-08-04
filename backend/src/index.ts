// Loads the repo-root .env regardless of npm workspace cwd (see config/load-env.ts)
import { loadRootEnv } from "./config/load-env.js";
loadRootEnv();
import Fastify, { type FastifyError } from "fastify";
import { healthRoute } from "./routes/health.js";
import { itemsRoute } from "./routes/items.js";

const PORT = Number(process.env.PORT ?? 4000);

export function buildServer() {
  const app = Fastify({
    logger: true, // pino — CODING_STANDARDS.md: no console.log in committed code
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
  app.register(itemsRoute);

  return app;
}

if (process.env.NODE_ENV !== "test") {
  const app = buildServer();
  app.listen({ port: PORT, host: "0.0.0.0" }).catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
}
