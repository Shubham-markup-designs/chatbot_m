import type { FastifyPluginAsync } from "fastify";
import { statusResponseSchema } from "../schemas/status.js";
import { getStatus } from "../services/status.js";

export const statusRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/api/status",
    { schema: { response: { 200: statusResponseSchema } } },
    async () => getStatus(),
  );
};
