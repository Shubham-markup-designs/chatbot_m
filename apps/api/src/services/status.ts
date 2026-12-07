import { applicationInfo } from "../config/app-info.js";
import { config } from "../config/env.js";
import type { StatusResponse } from "../schemas/status.js";

export function getStatus(): StatusResponse {
  return {
    ...applicationInfo,
    environment: config.nodeEnv,
    uptimeSeconds: process.uptime(),
  };
}
