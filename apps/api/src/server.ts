import { buildApp } from "./app.js";
import { config } from "./config/env.js";

const app = buildApp();
let shutdownStarted = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shutdownStarted) {
    return;
  }

  shutdownStarted = true;
  app.log.info({ signal }, "Graceful shutdown started");

  try {
    await app.close();
  } catch {
    app.log.error("Graceful shutdown failed");
    process.exitCode = 1;
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error({ err: error }, "Failed to start API server");
  process.exitCode = 1;
  await app.close();
}
