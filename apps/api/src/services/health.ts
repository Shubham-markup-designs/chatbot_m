import type { HealthResponse } from "@glasschat/shared";

export function getHealth(): HealthResponse {
  return {
    success: true,
    message: "GlassChat API is running",
  };
}
