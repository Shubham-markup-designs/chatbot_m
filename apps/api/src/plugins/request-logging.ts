import type { FastifyInstance } from "fastify";

export function registerRequestLogging(app: FastifyInstance): void {
  app.addHook("onResponse", async (request, reply) => {
    request.log.info(
      {
        method: request.method,
        route: request.routeOptions.url ?? "<unmatched>",
        statusCode: reply.statusCode,
      },
      "Request completed",
    );
  });
}
