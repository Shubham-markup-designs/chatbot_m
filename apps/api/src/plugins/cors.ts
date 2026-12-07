import cors from "@fastify/cors";
import type { FastifyInstance } from "fastify";
import { config } from "../config/env.js";

export function registerCors(app: FastifyInstance): void {
  app.register(cors, {
    origin: (origin, callback) => {
      callback(
        null,
        origin === config.frontendOrigin ? config.frontendOrigin : false,
      );
    },
    methods: ["GET", "POST"],
    allowedHeaders: ["content-type"],
    credentials: false,
    maxAge: 600,
  });
}
