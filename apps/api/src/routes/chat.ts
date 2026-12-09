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
import type { ChatRequestProtection } from "../services/ai/request-protection.js";
import { observeClientDisconnect } from "./client-disconnect.js";

export interface ChatAIService {
  generate(request: AIGenerationRequest): Promise<AIGenerationResponse>;
}

export interface ChatRouteOptions {
  getAIService: () => ChatAIService;
  timeoutMs: number;
  requestProtection: ChatRequestProtection;
  timeoutScheduler?: {
    schedule(callback: () => void, delayMs: number): unknown;
    cancel(handle: unknown): void;
  };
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
      case "AI_PROVIDER_REQUEST_FAILED":
        if (error.diagnostics?.httpStatus === 401 || error.diagnostics?.httpStatus === 403) {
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
        }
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
  const timeoutScheduler = options.timeoutScheduler ?? {
    schedule: (callback: () => void, delayMs: number) => setTimeout(callback, delayMs),
    cancel: (handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  };

  app.post("/api/chat", async (request, reply) => {
    const rateLimit = options.requestProtection.checkRateLimit(request.ip);
    if (!rateLimit.allowed) {
      reply.header("Retry-After", String(rateLimit.retryAfterSeconds));
      return reply.code(429).send({
        error: {
          code: "AI_RATE_LIMIT_EXCEEDED",
          message: "Too many chat requests. Please try again later.",
        },
      } satisfies ApiErrorResponse);
    }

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

    const releaseConcurrencySlot = options.requestProtection.tryAcquireConcurrencySlot();
    if (!releaseConcurrencySlot) {
      reply.header("Retry-After", "1");
      return reply.code(429).send({
        error: {
          code: "AI_CONCURRENCY_LIMIT_EXCEEDED",
          message: "The AI service is busy. Please try again shortly.",
        },
      } satisfies ApiErrorResponse);
    }

    const controller = new AbortController();
    let clientDisconnected = false;
    let cleanupDisconnectListeners = () => {};
    const clientDisconnectPromise = new Promise<never>((_resolve, reject) => {
      cleanupDisconnectListeners = observeClientDisconnect(
        reply.raw,
        controller,
        () => {
          clientDisconnected = true;
          reject(Symbol.for("glasschat.client-disconnected"));
        },
      );
    });
    let timeout: unknown;
    let timedOut = false;
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeout = timeoutScheduler.schedule(() => {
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
        clientDisconnectPromise,
      ]);
      const parsedResponse = chatResponseSchema.safeParse({
        success: true,
        message: {
          role: "assistant",
          content: result.text,
        },
        metadata: result.metadata,
      });
      if (!parsedResponse.success) {
        throw new AIProviderError(
          "AI_PROVIDER_REQUEST_FAILED",
          "AI provider returned an invalid response.",
        );
      }

      return reply.code(200).send(parsedResponse.data);
    } catch (error: unknown) {
      if (clientDisconnected) {
        return;
      }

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
        timeoutScheduler.cancel(timeout);
      }
      if (clientDisconnected || reply.raw.writableFinished || reply.raw.destroyed) {
        cleanupDisconnectListeners();
      }
      releaseConcurrencySlot();
    }
  });
};
