import type { FastifyPluginAsync } from "fastify";
import { healthResponseSchema } from "../schemas/health.js";
import { getHealth } from "../services/health.js";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/api/health",
    { schema: { response: { 200: healthResponseSchema } } },
    async () => getHealth(),
  );
};
