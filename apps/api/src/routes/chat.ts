import type { FastifyPluginAsync } from "fastify";
import {
  AIProviderError,
  type AIGenerationRequest,
  type AIGenerationResponse,
} from "../services/ai/ai.interface.js";
import {
  chatRequestSchema,
  chatResponseSchema,
} from "../schemas/chat.js";
import type { ApiErrorResponse } from "../schemas/api-error.js";

export interface ChatAIService {
  generate(request: AIGenerationRequest): Promise<AIGenerationResponse>;
}

export interface ChatRouteOptions {
  getAIService: () => ChatAIService;
  timeoutMs: number;
  provider?: string | undefined;
  model?: string | undefined;
}

interface MappedAIError {
  statusCode: number;
  response: ApiErrorResponse;
  logCode: string;
}

function mapAIError(error: unknown): MappedAIError {
  if (error instanceof AIProviderError) {
    switch (error.code) {
      case "AI_PROVIDER_ABORTED":
        return {
          statusCode: 504,
          response: {
            error: {
              code: "AI_PROVIDER_TIMEOUT",
              message: "The AI provider request timed out.",
            },
          },
          logCode: error.code,
        };
      case "AI_CONFIGURATION_ERROR":
      case "AI_PROVIDER_NOT_CONFIGURED":
      case "AI_PROVIDER_UNSUPPORTED":
        return {
          statusCode: 503,
          response: {
            error: {
              code: "AI_PROVIDER_UNAVAILABLE",
              message: "The AI provider is not available.",
            },
          },
          logCode: error.code,
        };
      case "AI_INVALID_INPUT":
        return {
          statusCode: 400,
          response: {
            error: {
              code: "VALIDATION_ERROR",
              message: "Request validation failed",
            },
          },
          logCode: error.code,
        };
      case "AI_PROVIDER_EMPTY_RESPONSE":
      case "AI_PROVIDER_REQUEST_FAILED":
        return {
          statusCode: 502,
          response: {
            error: {
              code: "AI_PROVIDER_ERROR",
              message: "The AI provider could not complete the request.",
            },
          },
          logCode: error.code,
        };
    }
  }

  return {
    statusCode: 500,
    response: {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    },
    logCode: "UNEXPECTED_AI_ERROR",
  };
}

function getSafeErrorName(error: unknown): string | undefined {
  if (!(error instanceof Error)) {
    return undefined;
  }

  return /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(error.name)
    ? error.name
    : undefined;
}

export const chatRoutes: FastifyPluginAsync<ChatRouteOptions> = async (
  app,
  options,
) => {
  app.post("/api/chat", async (request, reply) => {
    const parsedRequest = chatRequestSchema.safeParse(request.body);
    if (!parsedRequest.success) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          details: parsedRequest.error.issues.map((issue) => ({
            path: issue.path.length
              ? `body.${issue.path.map(String).join(".")}`
              : "body",
            message: "Invalid value",
          })),
        } satisfies ApiErrorResponse["error"],
      } satisfies ApiErrorResponse);
    }

    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(
          new AIProviderError(
            "AI_PROVIDER_ABORTED",
            "AI generation timed out.",
          ),
        );
      }, options.timeoutMs);
    });

    try {
      const aiService = options.getAIService();
      const result = await Promise.race([
        aiService.generate({
          messages: parsedRequest.data.messages,
          signal: controller.signal,
        }),
        timeoutPromise,
      ]);
      const response = chatResponseSchema.parse({
        success: true,
        message: {
          role: "assistant",
          content: result.text,
        },
        metadata: result.metadata,
      });

      return reply.code(200).send(response);
    } catch (error: unknown) {
      const mappedError = mapAIError(error);
      const diagnostics =
        error instanceof AIProviderError ? error.diagnostics : undefined;
      request.log.error(
        {
          errorCode: mappedError.logCode,
          errorName: diagnostics?.errorName ?? getSafeErrorName(error),
          httpStatus: diagnostics?.httpStatus,
          sdkCode: diagnostics?.sdkCode,
          provider: diagnostics?.provider ?? options.provider,
          model: diagnostics?.model ?? options.model,
          timedOut,
          timeoutMs: options.timeoutMs,
        },
        "AI chat request failed",
      );
      return reply.code(mappedError.statusCode).send(mappedError.response);
    } finally {
      if (timeout) {
        clearTimeout(timeout);
      }
    }
  });
};
