export type StatusResponse = {
  name: string;
  version: string;
  environment: "development" | "test" | "production";
  uptimeSeconds: number;
};

export const statusResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["name", "version", "environment", "uptimeSeconds"],
  properties: {
    name: { type: "string" },
    version: { type: "string" },
    environment: {
      type: "string",
      enum: ["development", "test", "production"],
    },
    uptimeSeconds: { type: "number", minimum: 0 },
  },
} as const;
