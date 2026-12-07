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

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().trim().min(1).default("127.0.0.1"),
  FRONTEND_ORIGIN: frontendOriginSchema.default("http://localhost:5173"),
  AI_PROVIDER_API_KEY: optionalNonEmptyString,
  DATABASE_URL: optionalNonEmptyString,
});

const result = environmentSchema.safeParse(process.env);

if (!result.success) {
  const details = result.error.issues
    .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
    .join("\n");

  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const config = {
  nodeEnv: result.data.NODE_ENV,
  port: result.data.PORT,
  host: result.data.HOST,
  frontendOrigin: result.data.FRONTEND_ORIGIN,
  aiProviderApiKey: result.data.AI_PROVIDER_API_KEY,
  databaseUrl: result.data.DATABASE_URL,
};
