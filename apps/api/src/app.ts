import Fastify, { LogController } from "fastify";
import { MAX_REQUEST_BODY_BYTES } from "./config/server.js";
import { config } from "./config/env.js";
import { registerCors } from "./plugins/cors.js";
import { registerErrorHandlers } from "./plugins/error-handler.js";
import { registerRequestLogging } from "./plugins/request-logging.js";
import { chatRoutes } from "./routes/chat.js";
import { healthRoutes } from "./routes/health.js";
import { statusRoutes } from "./routes/status.js";
import { AIService } from "./services/ai/ai.service.js";
import { createChatRequestProtection } from "./services/ai/request-protection.js";

export function buildApp() {
  const app = Fastify({
    trustProxy: false,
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
  let aiService: AIService | undefined;
  app.register(chatRoutes, {
    getAIService: () => {
      if (!aiService) {
        aiService = new AIService();
      }
      return aiService;
    },
    timeoutMs: config.aiRequestTimeoutMs,
    requestProtection: createChatRequestProtection({
      rateLimitMax: config.aiRateLimitMax,
      rateLimitWindowMs: config.aiRateLimitWindowMs,
      maxConcurrentRequests: config.aiMaxConcurrentRequests,
    }),
    provider: config.aiProvider,
    model: config.geminiModel,
  });

  return app;
}
