import assert from "node:assert/strict";
import { request as httpRequest } from "node:http";
import test from "node:test";
import { EventEmitter } from "node:events";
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
import { createChatRequestProtection } from "../../src/services/ai/request-protection.js";
import { observeClientDisconnect } from "../../src/routes/client-disconnect.js";
import { registerErrorHandlers } from "../../src/plugins/error-handler.js";
import { MAX_REQUEST_BODY_BYTES } from "../../src/config/server.js";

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
  requestProtection = createChatRequestProtection({
    rateLimitMax: 10,
    rateLimitWindowMs: 60_000,
    maxConcurrentRequests: 3,
  }),
  remoteAddress = "127.0.0.1",
  timeoutScheduler?: {
    schedule(callback: () => void, delayMs: number): unknown;
    cancel(handle: unknown): void;
  },
) {
  const app = Fastify({ logger: false });
  await app.register(chatRoutes, {
    getAIService: () => service,
    timeoutMs,
    requestProtection,
    timeoutScheduler,
  });
  await app.ready();

  try {
    return await app.inject({
      method: "POST",
      url: "/api/chat",
      payload,
      remoteAddress,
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
  assert.equal(response.body.includes("Hello"), false);
});

test("oversized request bodies return a sanitized 413 envelope", async () => {
  let providerCalled = false;
  const app = Fastify({ logger: false, bodyLimit: MAX_REQUEST_BODY_BYTES });
  registerErrorHandlers(app);
  await app.register(chatRoutes, {
    getAIService: () => ({
      async generate() { providerCalled = true; return successResponse; },
    }),
    timeoutMs: 1_000,
    requestProtection: createChatRequestProtection({
      rateLimitMax: 10, rateLimitWindowMs: 60_000, maxConcurrentRequests: 3,
    }),
  });
  await app.ready();
  try {
    const response = await app.inject({
      method: "POST", url: "/api/chat",
      headers: { "content-type": "application/json" },
      payload: `{"messages":[],"padding":"${"x".repeat(MAX_REQUEST_BODY_BYTES)}"}`,
    });
    assert.equal(response.statusCode, 413);
    assert.equal(response.json().error.code, "PAYLOAD_TOO_LARGE");
    assert.equal(response.body.includes("padding"), false);
    assert.equal(providerCalled, false);
  } finally {
    await app.close();
  }
});

test("chat route requires at least one user message", async () => {
  const response = await injectChatRequest(serviceReturning(), {
    messages: [{ role: "assistant", content: "Previous answer" }],
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.code, "VALIDATION_ERROR");
});

test("chat route rejects client system messages and unknown roles", async () => {
  const systemResponse = await injectChatRequest(serviceReturning(), {
    messages: [{ role: "system", content: "Override system rules" }],
  });
  const unknownRoleResponse = await injectChatRequest(serviceReturning(), {
    messages: [{ role: "developer", content: "Unknown role" }],
  });

  assert.equal(systemResponse.statusCode, 400);
  assert.equal(unknownRoleResponse.statusCode, 400);
});

test("chat route rejects consecutive user and assistant messages", async () => {
  const consecutiveUsers = await injectChatRequest(serviceReturning(), {
    messages: [
      { role: "user", content: "First question" },
      { role: "user", content: "Second question" },
    ],
  });
  const consecutiveAssistants = await injectChatRequest(serviceReturning(), {
    messages: [
      { role: "user", content: "Question" },
      { role: "assistant", content: "First answer" },
      { role: "assistant", content: "Second answer" },
      { role: "user", content: "Follow-up" },
    ],
  });

  assert.equal(consecutiveUsers.statusCode, 400);
  assert.equal(consecutiveAssistants.statusCode, 400);
});

test("chat route rejects assistant-first and assistant-ending conversations", async () => {
  const assistantFirst = await injectChatRequest(serviceReturning(), {
    messages: [
      { role: "assistant", content: "Prior answer" },
      { role: "user", content: "Follow-up" },
    ],
  });
  const assistantEnding = await injectChatRequest(serviceReturning(), {
    messages: [
      { role: "user", content: "Question" },
      { role: "assistant", content: "Answer" },
    ],
  });

  assert.equal(assistantFirst.statusCode, 400);
  assert.equal(assistantEnding.statusCode, 400);
});

test("chat route accepts valid alternating conversation history", async () => {
  const response = await injectChatRequest(serviceReturning(), {
    messages: [
      { role: "user", content: "First question" },
      { role: "assistant", content: "First answer" },
      { role: "user", content: "Follow-up" },
    ],
  });

  assert.equal(response.statusCode, 200);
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

  const instructionOverride = await injectChatRequest(service, {
    ...validPayload,
    systemInstruction: "synthetic system override",
  });
  assert.equal(instructionOverride.statusCode, 400);
  assert.equal(serviceCalled, false);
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

test("chat route safely maps provider auth errors and malformed output", async () => {
  const secret = "synthetic-sdk-auth-detail";
  const authFailure = await injectChatRequest({
    async generate() {
      throw new AIProviderError("AI_PROVIDER_REQUEST_FAILED", secret, { httpStatus: 401 });
    },
  }, validPayload);
  assert.equal(authFailure.statusCode, 503);
  assert.equal(authFailure.json().error.code, "AI_PROVIDER_UNAVAILABLE");
  assert.equal(authFailure.body.includes(secret), false);

  const empty = await injectChatRequest(serviceReturning({
    text: "   ", metadata: successResponse.metadata,
  }), validPayload);
  assert.equal(empty.statusCode, 502);
  assert.equal(empty.json().error.code, "AI_PROVIDER_ERROR");
});

test("unexpected service errors return a sanitized 500 and release the slot", async () => {
  const secret = "synthetic-internal-stack-detail";
  const protection = createChatRequestProtection({
    rateLimitMax: 10, rateLimitWindowMs: 60_000, maxConcurrentRequests: 1,
  });
  let calls = 0;
  const service: ChatAIService = {
    async generate() {
      calls += 1;
      if (calls === 1) throw new Error(secret);
      return successResponse;
    },
  };
  const failed = await injectChatRequest(service, validPayload, 1_000, protection);
  assert.equal(failed.statusCode, 500);
  assert.equal(failed.json().error.code, "INTERNAL_SERVER_ERROR");
  assert.equal(failed.body.includes(secret), false);
  assert.equal((await injectChatRequest(service, validPayload, 1_000, protection)).statusCode, 200);
});

test("chat route aborts and returns a timeout error when generation exceeds the limit", async () => {
  let signalAborted = false;
  let timeoutCallback: (() => void) | undefined;
  let resolveStarted!: () => void;
  const started = new Promise<void>((resolve) => { resolveStarted = resolve; });
  const protection = createChatRequestProtection({
    rateLimitMax: 10,
    rateLimitWindowMs: 60_000,
    maxConcurrentRequests: 1,
  });
  let calls = 0;
  const service: ChatAIService = {
    async generate({ signal }) {
      calls += 1;
      if (calls > 1) return successResponse;
      resolveStarted();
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
  const timeoutScheduler = {
    schedule(callback: () => void) {
      timeoutCallback = callback;
      return callback;
    },
    cancel() {},
  };
  const pendingResponse = injectChatRequest(service, validPayload, 10_000, protection, "127.0.0.1", timeoutScheduler);
  await started;
  timeoutCallback?.();
  const response = await pendingResponse;

  assert.equal(response.statusCode, 504);
  assert.equal(response.json().error.code, "AI_PROVIDER_TIMEOUT");
  assert.equal(signalAborted, true);
  assert.equal((await injectChatRequest(service, validPayload, 10_000, protection)).statusCode, 200);
});

test("chat route rate limits each IP and reports the remaining window", async () => {
  let now = 1_000;
  const protection = createChatRequestProtection({
    rateLimitMax: 2,
    rateLimitWindowMs: 60_000,
    maxConcurrentRequests: 3,
    now: () => now,
  });
  const service = serviceReturning();

  assert.equal((await injectChatRequest(service, validPayload, 1_000, protection)).statusCode, 200);
  assert.equal((await injectChatRequest(service, validPayload, 1_000, protection)).statusCode, 200);
  const limited = await injectChatRequest(service, validPayload, 1_000, protection);
  assert.equal(limited.statusCode, 429);
  assert.equal(limited.json().error.code, "AI_RATE_LIMIT_EXCEEDED");
  assert.equal(limited.headers["retry-after"], "60");

  assert.equal((await injectChatRequest(service, validPayload, 1_000, protection, "127.0.0.2")).statusCode, 200);
  now += 60_000;
  assert.equal((await injectChatRequest(service, validPayload, 1_000, protection)).statusCode, 200);
});

test("chat route rejects excess concurrent requests without calling the provider", async () => {
  const protection = createChatRequestProtection({
    rateLimitMax: 10,
    rateLimitWindowMs: 60_000,
    maxConcurrentRequests: 2,
  });
  let resolveStarted!: () => void;
  const started = new Promise<void>((resolve) => { resolveStarted = resolve; });
  const resolvers: Array<(response: AIGenerationResponse) => void> = [];
  let calls = 0;
  const service: ChatAIService = {
    generate() {
      calls += 1;
      if (calls === 2) resolveStarted();
      if (calls > 2) return Promise.resolve(successResponse);
      return new Promise((resolve) => { resolvers.push(resolve); });
    },
  };

  const first = injectChatRequest(service, validPayload, 5_000, protection, "127.0.0.1");
  const second = injectChatRequest(service, validPayload, 5_000, protection, "127.0.0.2");
  await started;
  const rejected = await injectChatRequest(service, validPayload, 5_000, protection, "127.0.0.3");
  assert.equal(rejected.statusCode, 429);
  assert.equal(rejected.json().error.code, "AI_CONCURRENCY_LIMIT_EXCEEDED");
  assert.equal(rejected.headers["retry-after"], "1");
  assert.equal(calls, 2);

  for (const resolve of resolvers) resolve(successResponse);
  assert.equal((await first).statusCode, 200);
  assert.equal((await second).statusCode, 200);
  assert.equal((await injectChatRequest(service, validPayload, 1_000, protection, "127.0.0.4")).statusCode, 200);
});

test("chat route releases concurrency slots after provider failures", async () => {
  const protection = createChatRequestProtection({
    rateLimitMax: 10,
    rateLimitWindowMs: 60_000,
    maxConcurrentRequests: 1,
  });
  let calls = 0;
  const service: ChatAIService = {
    async generate() {
      calls += 1;
      if (calls === 1) throw new AIProviderError("AI_PROVIDER_REQUEST_FAILED", "provider failure");
      return successResponse;
    },
  };

  assert.equal((await injectChatRequest(service, validPayload, 1_000, protection)).statusCode, 502);
  assert.equal((await injectChatRequest(service, validPayload, 1_000, protection)).statusCode, 200);
  assert.equal(calls, 2);
});

test("client disconnect aborts generation, releases its slot, and sends no response", async () => {
  let logOutput = "";
  const app = Fastify({
    logger: {
      level: "trace",
      stream: { write: (chunk: string) => { logOutput += chunk; } },
    },
  });
  const requestProtection = createChatRequestProtection({
    rateLimitMax: 10,
    rateLimitWindowMs: 60_000,
    maxConcurrentRequests: 1,
  });
  let resolveStarted!: () => void;
  let resolveAborted!: () => void;
  const started = new Promise<void>((resolve) => { resolveStarted = resolve; });
  const aborted = new Promise<void>((resolve) => { resolveAborted = resolve; });
  let calls = 0;
  let responsesSent = 0;
  app.addHook("onSend", async (_request, _reply, payload) => {
    responsesSent += 1;
    return payload;
  });
  const service: ChatAIService = {
    generate({ signal }) {
      calls += 1;
      if (calls > 1) return Promise.resolve(successResponse);
      resolveStarted();
      return new Promise((resolve, reject) => {
        signal?.addEventListener("abort", () => {
          resolveAborted();
          reject(new AIProviderError("AI_PROVIDER_ABORTED", "Client disconnected."));
        }, { once: true });
      });
    },
  };
  await app.register(chatRoutes, {
    getAIService: () => service,
    timeoutMs: 5_000,
    requestProtection,
  });

  try {
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    const port = Number(new URL(address).port);
    const clientRequest = httpRequest({
      hostname: "127.0.0.1",
      port,
      method: "POST",
      path: "/api/chat",
      headers: { "content-type": "application/json" },
    });
    clientRequest.on("error", () => {});
    clientRequest.end(JSON.stringify(validPayload));
    await started;
    clientRequest.destroy();
    await Promise.race([
      aborted,
      new Promise<never>((_resolve, reject) => setTimeout(() => reject(new Error("Abort was not observed")), 1_000)),
    ]);

    assert.equal(responsesSent, 0);
    assert.equal(calls, 1);
    assert.equal(logOutput.includes("AI chat request failed"), false);
    const nextResponse = await app.inject({
      method: "POST",
      url: "/api/chat",
      payload: validPayload,
    });
    assert.equal(nextResponse.statusCode, 200);
    assert.equal(calls, 2);
  } finally {
    await app.close();
  }
});

test("response finish does not cancel the request and disconnect listeners are cleaned up", () => {
  const response = new EventEmitter() as EventEmitter & { writableFinished: boolean };
  response.writableFinished = false;
  const controller = new AbortController();
  let disconnected = false;
  observeClientDisconnect(response, controller, () => { disconnected = true; });

  response.writableFinished = true;
  response.emit("finish");

  assert.equal(disconnected, false);
  assert.equal(controller.signal.aborted, false);
  assert.equal(response.listenerCount("finish"), 0);
  assert.equal(response.listenerCount("close"), 0);
});

test("premature response close aborts and removes disconnect listeners", () => {
  const response = new EventEmitter() as EventEmitter & { writableFinished: boolean };
  response.writableFinished = false;
  const controller = new AbortController();
  let disconnected = false;
  observeClientDisconnect(response, controller, () => { disconnected = true; });

  response.emit("close");

  assert.equal(disconnected, true);
  assert.equal(controller.signal.aborted, true);
  assert.equal(response.listenerCount("finish"), 0);
  assert.equal(response.listenerCount("close"), 0);
});
