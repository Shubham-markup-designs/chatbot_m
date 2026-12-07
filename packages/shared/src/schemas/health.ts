export const healthResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["success", "message"],
  properties: {
    success: { const: true },
    message: { const: "GlassChat API is running" },
  },
} as const;
