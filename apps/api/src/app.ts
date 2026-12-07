import Fastify, { LogController } from "fastify";
import { MAX_REQUEST_BODY_BYTES } from "./config/server.js";
import { registerCors } from "./plugins/cors.js";
import { registerErrorHandlers } from "./plugins/error-handler.js";
import { registerRequestLogging } from "./plugins/request-logging.js";
import { healthRoutes } from "./routes/health.js";
import { statusRoutes } from "./routes/status.js";

export function buildApp() {
  const app = Fastify({
    bodyLimit: MAX_REQUEST_BODY_BYTES,
    logController: new LogController({ disableRequestLogging: true }),
    logger: {
      level: "info",
      redact: {
        paths: ["req.headers.authorization", "req.headers.cookie"],
        censor: "[REDACTED]",
      },
    },
  });

  registerErrorHandlers(app);
  registerRequestLogging(app);
  registerCors(app);
  app.register(healthRoutes);
  app.register(statusRoutes);

  return app;
}
