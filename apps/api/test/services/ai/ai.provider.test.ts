import assert from "node:assert/strict";
import test from "node:test";
import { ApiError, type GenerateContentParameters } from "@google/genai";
import {
  AIProviderError,
  type AIProvider,
} from "../../../src/services/ai/ai.interface.js";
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
};

function createGeminiProvider(
  generateContent: GeminiModelClient["generateContent"],
): GeminiProvider {
  return new GeminiProvider({
    model: "configured-test-model",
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
  let factoryOptions: { apiKey: string; model: string } | undefined;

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

test("Gemini messages map system, user, and assistant roles to SDK input", async () => {
  let submitted: GenerateContentParameters | undefined;
  const provider = createGeminiProvider(async (parameters) => {
    submitted = parameters;
    return { text: "response", modelVersion: "served-model" };
  });
  const signal = new AbortController().signal;

  await provider.generate({
    messages: [
      { role: "system", content: "Be helpful." },
      { role: "user", content: "First question" },
      { role: "assistant", content: "First answer" },
      { role: "system", content: "Be concise." },
      { role: "user", content: "Follow-up" },
    ],
    signal,
  });

  assert.ok(submitted);
  assert.equal(submitted.model, "configured-test-model");
  assert.equal(
    submitted.config?.systemInstruction,
    "Be helpful.\n\nBe concise.",
  );
  assert.strictEqual(submitted.config?.abortSignal, signal);
  assert.deepEqual(submitted.contents, [
    { role: "user", parts: [{ text: "First question" }] },
    { role: "model", parts: [{ text: "First answer" }] },
    { role: "user", parts: [{ text: "Follow-up" }] },
  ]);
});

test("Gemini response is normalized with text and model metadata", async () => {
  const provider = createGeminiProvider(async () => ({
    text: "  Generated answer  ",
    modelVersion: "served-model",
  }));

  const result = await provider.generate({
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
