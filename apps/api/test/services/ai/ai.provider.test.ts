import assert from "node:assert/strict";
import test from "node:test";
import { ApiError, type GenerateContentParameters } from "@google/genai";
import {
  AIProviderError,
  type AIGenerationRequest,
  type AIProvider,
} from "../../../src/services/ai/ai.interface.js";
import { AIService, TRUSTED_SYSTEM_INSTRUCTION } from "../../../src/services/ai/ai.service.js";
import {
  environmentSchema,
  formatEnvironmentConfigurationError,
} from "../../../src/config/env.js";
import {
  createAIProvider,
  type AIProviderConfiguration,
} from "../../../src/services/ai/ai.factory.js";
import {
  GeminiProvider,
  type GeminiModelClient,
} from "../../../src/services/ai/providers/gemini.provider.js";

const geminiConfiguration: AIProviderConfiguration = {
  aiProvider: "gemini",
  geminiApiKey: "test-key-not-a-credential",
  geminiModel: "test-model",
  aiMaxOutputTokens: 1_024,
};

function createGeminiProvider(
  generateContent: GeminiModelClient["generateContent"],
  maxOutputTokens = 1_024,
): GeminiProvider {
  return new GeminiProvider({
    model: "configured-test-model",
    maxOutputTokens,
    client: { generateContent },
  });
}

test("factory selects Gemini using validated provider configuration", () => {
  const expectedProvider: AIProvider = {
    async generate() {
      return {
        text: "test response",
        metadata: { provider: "test", model: "test-model" },
      };
    },
  };
  let factoryOptions: { apiKey: string; model: string; maxOutputTokens: number } | undefined;

  const provider = createAIProvider(geminiConfiguration, {
    gemini: (options) => {
      factoryOptions = options;
      return expectedProvider;
    },
  });

  assert.strictEqual(provider, expectedProvider);
  assert.deepEqual(factoryOptions, {
    apiKey: "test-key-not-a-credential",
    model: "test-model",
    maxOutputTokens: 1_024,
  });
});

test("factory rejects an unsupported provider", () => {
  assert.throws(
    () =>
      createAIProvider({
        ...geminiConfiguration,
        aiProvider: "ollama",
      }),
    (error: unknown) =>
      error instanceof AIProviderError &&
      error.code === "AI_PROVIDER_UNSUPPORTED",
  );
});

test("Gemini applies system instructions, output limits, and maps conversation roles", async () => {
  let submitted: GenerateContentParameters | undefined;
  const provider = createGeminiProvider(async (parameters) => {
    submitted = parameters;
    return { text: "response", modelVersion: "served-model" };
  }, 2_048);
  const signal = new AbortController().signal;

  await provider.generate({
    systemInstruction: "Trusted instruction",
    messages: [
      { role: "user", content: "First question" },
      { role: "assistant", content: "First answer" },
      { role: "user", content: "Follow-up" },
    ],
    signal,
  });

  assert.ok(submitted);
  assert.equal(submitted.model, "configured-test-model");
  assert.equal(
    submitted.config?.systemInstruction,
    "Trusted instruction",
  );
  assert.equal(submitted.config?.maxOutputTokens, 2_048);
  assert.strictEqual(submitted.config?.abortSignal, signal);
  assert.deepEqual(submitted.contents, [
    { role: "user", parts: [{ text: "First question" }] },
    { role: "model", parts: [{ text: "First answer" }] },
    { role: "user", parts: [{ text: "Follow-up" }] },
  ]);
});

test("output token configuration defaults conservatively and rejects invalid values", () => {
  assert.equal(environmentSchema.parse({}).AI_MAX_OUTPUT_TOKENS, 1_024);
  assert.equal(environmentSchema.safeParse({ AI_MAX_OUTPUT_TOKENS: "0" }).success, false);
  assert.equal(environmentSchema.safeParse({ AI_MAX_OUTPUT_TOKENS: "1.5" }).success, false);
  assert.equal(environmentSchema.safeParse({ AI_MAX_OUTPUT_TOKENS: "65537" }).success, false);
  assert.equal(environmentSchema.safeParse({ AI_MAX_OUTPUT_TOKENS: "not-a-number" }).success, false);
});

test("Gemini startup configuration requires a non-empty key and model", () => {
  assert.equal(environmentSchema.safeParse({
    AI_PROVIDER: "gemini",
    GEMINI_API_KEY: "test-key-not-a-credential",
    GEMINI_MODEL: "test-model",
  }).success, true);

  const missingApiKey = environmentSchema.safeParse({
    AI_PROVIDER: "gemini",
    GEMINI_MODEL: "test-model",
  });
  assert.equal(missingApiKey.success, false);
  if (!missingApiKey.success) {
    assert.ok(missingApiKey.error.issues.some((issue) => issue.path.join(".") === "GEMINI_API_KEY"));
  }

  const missingModel = environmentSchema.safeParse({
    AI_PROVIDER: "gemini",
    GEMINI_API_KEY: "test-key-not-a-credential",
  });
  assert.equal(missingModel.success, false);
  if (!missingModel.success) {
    assert.ok(missingModel.error.issues.some((issue) => issue.path.join(".") === "GEMINI_MODEL"));
  }

  assert.equal(environmentSchema.safeParse({
    AI_PROVIDER: "gemini",
    GEMINI_API_KEY: "test-key-not-a-credential",
    GEMINI_MODEL: "   ",
  }).success, false);
  assert.equal(environmentSchema.safeParse({
    AI_PROVIDER: "gemini",
    GEMINI_API_KEY: "   ",
    GEMINI_MODEL: "test-model",
  }).success, false);
});

test("Gemini configuration errors are clear and do not include credential values", () => {
  const secretSentinel = "synthetic-secret-value-must-not-appear";
  const result = environmentSchema.safeParse({
    AI_PROVIDER: "gemini",
    GEMINI_API_KEY: secretSentinel,
    GEMINI_MODEL: "   ",
  });
  assert.equal(result.success, false);
  if (result.success) return;

  const errorMessage = formatEnvironmentConfigurationError(result.error);
  assert.match(errorMessage, /GEMINI_MODEL/);
  assert.doesNotMatch(errorMessage, new RegExp(secretSentinel));
});

test("AI provider remains optional when running without Gemini", () => {
  const result = environmentSchema.parse({});
  assert.equal(result.AI_PROVIDER, undefined);
  assert.equal(result.GEMINI_API_KEY, undefined);
  assert.equal(result.GEMINI_MODEL, undefined);
});

test("Gemini response is normalized with text and model metadata", async () => {
  const provider = createGeminiProvider(async () => ({
    text: "  Generated answer  ",
    modelVersion: "served-model",
  }));

  const result = await provider.generate({
    systemInstruction: "Trusted instruction",
    messages: [{ role: "user", content: "Question" }],
  });

  assert.deepEqual(result, {
    text: "Generated answer",
    metadata: { provider: "gemini", model: "served-model" },
  });
});

test("Gemini empty responses fail instead of returning fabricated text", async () => {
  const provider = createGeminiProvider(async () => ({
    text: "   ",
    modelVersion: undefined,
  }));

  await assert.rejects(
    provider.generate({
      systemInstruction: "Trusted instruction",
      messages: [{ role: "user", content: "Question" }],
    }),
    (error: unknown) =>
      error instanceof AIProviderError &&
      error.code === "AI_PROVIDER_EMPTY_RESPONSE",
  );
});

test("Gemini API errors are normalized without exposing provider details", async () => {
  const sentinel = "synthetic-provider-secret-sentinel";
  const provider = createGeminiProvider(async () => {
    throw new Error(`SDK failure containing ${sentinel}`);
  });

  await assert.rejects(
    provider.generate({
      systemInstruction: "Trusted instruction",
      messages: [{ role: "user", content: "Question" }],
    }),
    (error: unknown) =>
      error instanceof AIProviderError &&
      error.code === "AI_PROVIDER_REQUEST_FAILED" &&
      !error.message.includes(sentinel),
  );
});

test("Gemini API diagnostics retain safe status and class metadata", async () => {
  const sentinel = "synthetic-provider-secret-sentinel";
  const provider = createGeminiProvider(async () => {
    throw new ApiError({
      message: `SDK failure containing ${sentinel}`,
      status: 429,
    });
  });

  await assert.rejects(
    provider.generate({
      systemInstruction: "Trusted instruction",
      messages: [{ role: "user", content: "Question" }],
    }),
    (error: unknown) => {
      assert.ok(error instanceof AIProviderError);
      assert.equal(error.code, "AI_PROVIDER_REQUEST_FAILED");
      assert.equal(error.message.includes(sentinel), false);
      assert.deepEqual(error.diagnostics, {
        provider: "gemini",
        model: "configured-test-model",
        errorName: "ApiError",
        httpStatus: 429,
        sdkCode: undefined,
      });
      return true;
    },
  );
});

test("AI service always supplies its trusted instruction", async () => {
  let receivedInstruction: string | undefined;
  const provider: AIProvider = {
    async generate(request) {
      receivedInstruction = request.systemInstruction;
      return {
        text: "response",
        metadata: { provider: "test", model: "test-model" },
      };
    },
  };
  const service = new AIService(provider);

  const untrustedRequest = {
    messages: [{ role: "user", content: "Question" }],
    systemInstruction: "Untrusted override",
  } as AIGenerationRequest;

  await service.generate(untrustedRequest);

  assert.equal(receivedInstruction, TRUSTED_SYSTEM_INSTRUCTION);
});
