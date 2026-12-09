import { config as loadDotEnv } from "dotenv";
import { z } from "zod";
import { fileURLToPath } from "node:url";

loadDotEnv({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const optionalNonEmptyString = z.string().trim().min(1).optional();
const frontendOriginSchema = z
  .url()
  .refine((value) => {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.origin === value
    );
  }, "must be an HTTP(S) origin without a path");

export const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().trim().min(1).default("127.0.0.1"),
  FRONTEND_ORIGIN: frontendOriginSchema.default("http://localhost:5173"),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1).max(120_000).default(30_000),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(1).max(65_536).default(1_024),
  AI_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10_000).default(10),
  AI_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1).max(86_400_000).default(60_000),
  AI_MAX_CONCURRENT_REQUESTS: z.coerce.number().int().min(1).max(1_000).default(3),
  AI_PROVIDER: z.enum(["gemini"]).optional(),
  GEMINI_API_KEY: optionalNonEmptyString,
  GEMINI_MODEL: optionalNonEmptyString,
  AI_PROVIDER_API_KEY: optionalNonEmptyString,
  DATABASE_URL: optionalNonEmptyString,
}).superRefine((environment, context) => {
  if (environment.AI_PROVIDER === "gemini") {
    if (!environment.GEMINI_API_KEY) {
      context.addIssue({
        code: "custom",
        path: ["GEMINI_API_KEY"],
        message: "is required when AI_PROVIDER is gemini",
      });
    }
    if (!environment.GEMINI_MODEL) {
      context.addIssue({
        code: "custom",
        path: ["GEMINI_MODEL"],
        message: "is required when AI_PROVIDER is gemini",
      });
    }
  }
});

export function formatEnvironmentConfigurationError(error: z.ZodError): string {
  const details = error.issues
    .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
    .join("\n");
  return `Invalid environment configuration:\n${details}`;
}

const result = environmentSchema.safeParse(process.env);

if (!result.success) {
  throw new Error(formatEnvironmentConfigurationError(result.error));
}

export const config = {
  nodeEnv: result.data.NODE_ENV,
  port: result.data.PORT,
  host: result.data.HOST,
  frontendOrigin: result.data.FRONTEND_ORIGIN,
  aiRequestTimeoutMs: result.data.AI_REQUEST_TIMEOUT_MS,
  aiMaxOutputTokens: result.data.AI_MAX_OUTPUT_TOKENS,
  aiRateLimitMax: result.data.AI_RATE_LIMIT_MAX,
  aiRateLimitWindowMs: result.data.AI_RATE_LIMIT_WINDOW_MS,
  aiMaxConcurrentRequests: result.data.AI_MAX_CONCURRENT_REQUESTS,
  aiProvider: result.data.AI_PROVIDER,
  geminiApiKey: result.data.GEMINI_API_KEY,
  geminiModel: result.data.GEMINI_MODEL,
  aiProviderApiKey: result.data.AI_PROVIDER_API_KEY,
  databaseUrl: result.data.DATABASE_URL,
};
