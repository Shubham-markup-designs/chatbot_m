import { z } from "zod";

export const MAX_CHAT_MESSAGES = 30;
export const MAX_MESSAGE_CHARACTERS = 10_000;
export const MAX_COMBINED_MESSAGE_CHARACTERS = 30_000;

const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .max(MAX_MESSAGE_CHARACTERS)
    .refine((content) => content.trim().length > 0),
}).strict();

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(MAX_CHAT_MESSAGES),
}).strict().superRefine(({ messages }, context) => {
  if (!messages.some((message) => message.role === "user")) {
    context.addIssue({
      code: "custom",
      path: ["messages"],
      message: "At least one user message is required.",
    });
  }

  if (messages[0]?.role !== "user") {
    context.addIssue({
      code: "custom",
      path: ["messages", 0, "role"],
      message: "The conversation must start with a user message.",
    });
  }

  for (let index = 1; index < messages.length; index += 1) {
    if (messages[index]?.role === messages[index - 1]?.role) {
      context.addIssue({
        code: "custom",
        path: ["messages", index, "role"],
        message: "Conversation roles must alternate.",
      });
    }
  }

  if (messages.at(-1)?.role !== "user") {
    context.addIssue({
      code: "custom",
      path: ["messages", messages.length - 1, "role"],
      message: "The conversation must end with a user message.",
    });
  }

  const combinedCharacters = messages.reduce(
    (total, message) => total + message.content.length,
    0,
  );
  if (combinedCharacters > MAX_COMBINED_MESSAGE_CHARACTERS) {
    context.addIssue({
      code: "custom",
      path: ["messages"],
      message: "Combined message content exceeds the allowed size.",
    });
  }
});

export const chatResponseSchema = z.object({
  success: z.literal(true),
  message: z.object({
    role: z.literal("assistant"),
    content: z.string().refine((content) => content.trim().length > 0),
  }).strict(),
  metadata: z.object({
    provider: z.string().min(1),
    model: z.string().min(1),
  }).strict(),
}).strict();

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatResponse = z.infer<typeof chatResponseSchema>;
