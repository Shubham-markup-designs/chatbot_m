import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import type {
  AIGenerationRequest,
  AIGenerationResponse,
} from "../../src/services/ai/ai.interface.js";
import { AIProviderError } from "../../src/services/ai/ai.interface.js";
import {
  chatRoutes,
  type ChatAIService,
} from "../../src/routes/chat.js";
import {
  MAX_CHAT_MESSAGES,
  MAX_COMBINED_MESSAGE_CHARACTERS,
  MAX_MESSAGE_CHARACTERS,
} from "../../src/schemas/chat.js";

const validPayload = {
  messages: [{ role: "user", content: "Hello" }],
};

const successResponse: AIGenerationResponse = {
  text: "Hello from the assistant.",
  metadata: { provider: "gemini", model: "test-model" },
};

async function injectChatRequest(
  service: ChatAIService,
  payload: Record<string, unknown>,
  timeoutMs = 1_000,
) {
  const app = Fastify({ logger: false });
  await app.register(chatRoutes, {
    getAIService: () => service,
    timeoutMs,
  });
  await app.ready();

  try {
    return await app.inject({
      method: "POST",
      url: "/api/chat",
      payload,
    });
  } finally {
    await app.close();
  }
}

function serviceReturning(
  response: AIGenerationResponse = successResponse,
): ChatAIService {
  return {
    async generate() {
      return response;
    },
  };
}

test("chat route returns normalized assistant response from the AI service", async () => {
  let received: AIGenerationRequest | undefined;
  const service: ChatAIService = {
    async generate(request) {
      received = request;
      return successResponse;
    },
  };

  const response = await injectChatRequest(service, validPayload);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), {
    success: true,
    message: { role: "assistant", content: "Hello from the assistant." },
    metadata: { provider: "gemini", model: "test-model" },
  });
  assert.deepEqual(received?.messages, validPayload.messages);
  assert.ok(received?.signal);
});

test("chat route rejects an empty message array", async () => {
  const response = await injectChatRequest(serviceReturning(), { messages: [] });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.code, "VALIDATION_ERROR");
});

test("chat route requires at least one user message", async () => {
  const response = await injectChatRequest(serviceReturning(), {
    messages: [{ role: "assistant", content: "Previous answer" }],
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.code, "VALIDATION_ERROR");
});

test("chat route rejects malformed roles and whitespace-only content", async () => {
  const invalidRoleResponse = await injectChatRequest(serviceReturning(), {
    messages: [{ role: "developer", content: "Not allowed" }],
  });
  const emptyContentResponse = await injectChatRequest(serviceReturning(), {
    messages: [{ role: "user", content: "   " }],
  });

  assert.equal(invalidRoleResponse.statusCode, 400);
  assert.equal(emptyContentResponse.statusCode, 400);
});

test("chat route rejects an oversized individual message", async () => {
  const response = await injectChatRequest(serviceReturning(), {
    messages: [{ role: "user", content: "x".repeat(MAX_MESSAGE_CHARACTERS + 1) }],
  });

  assert.equal(response.statusCode, 400);
});

test("chat route rejects excessive message counts", async () => {
  const response = await injectChatRequest(serviceReturning(), {
    messages: Array.from({ length: MAX_CHAT_MESSAGES + 1 }, () => ({
      role: "user",
      content: "x",
    })),
  });

  assert.equal(response.statusCode, 400);
});

test("chat route rejects combined message content over the limit", async () => {
  const messageCount = Math.ceil(MAX_COMBINED_MESSAGE_CHARACTERS / 8_000);
  const response = await injectChatRequest(serviceReturning(), {
    messages: Array.from({ length: messageCount }, (_, index) => ({
      role: index === 0 ? "user" : "assistant",
      content: "x".repeat(8_000),
    })),
  });

  assert.equal(response.statusCode, 400);
});

test("chat route rejects client-supplied provider credentials", async () => {
  let serviceCalled = false;
  const service: ChatAIService = {
    async generate() {
      serviceCalled = true;
      return successResponse;
    },
  };
  const response = await injectChatRequest(service, {
    ...validPayload,
    provider: "gemini",
    apiKey: "synthetic-client-secret",
  });

  assert.equal(response.statusCode, 400);
  assert.equal(serviceCalled, false);
  assert.equal(response.body.includes("synthetic-client-secret"), false);
});

test("chat route maps provider failures without returning raw details", async () => {
  const sentinel = "synthetic-provider-error-secret";
  const service: ChatAIService = {
    async generate() {
      throw new AIProviderError(
        "AI_PROVIDER_REQUEST_FAILED",
        `SDK failure ${sentinel}`,
      );
    },
  };
  const response = await injectChatRequest(service, validPayload);

  assert.equal(response.statusCode, 502);
  assert.equal(response.json().error.code, "AI_PROVIDER_ERROR");
  assert.equal(response.body.includes(sentinel), false);
});

test("chat route aborts and returns a timeout error when generation exceeds the limit", async () => {
  let signalAborted = false;
  const service: ChatAIService = {
    async generate({ signal }) {
      return new Promise<AIGenerationResponse>((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          signalAborted = true;
          reject(
            new AIProviderError(
              "AI_PROVIDER_ABORTED",
              "Generation was cancelled.",
            ),
          );
        }, { once: true });
      });
    },
  };
  const response = await injectChatRequest(service, validPayload, 10);

  assert.equal(response.statusCode, 504);
  assert.equal(response.json().error.code, "AI_PROVIDER_TIMEOUT");
  assert.equal(signalAborted, true);
});
