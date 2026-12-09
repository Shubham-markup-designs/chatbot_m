import {
  GoogleGenAI,
  type Content,
  type GenerateContentConfig,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from "@google/genai";
import {
  AIProviderError,
  type AIMessage,
  type AIProvider,
  type AIProviderRequest,
  type AIProviderErrorDiagnostics,
  type AIGenerationResponse,
} from "../ai.interface.js";

export interface GeminiModelClient {
  generateContent(
    parameters: GenerateContentParameters,
  ): Promise<Pick<GenerateContentResponse, "text" | "modelVersion">>;
}

export interface GeminiProviderOptions {
  apiKey?: string;
  model: string;
  maxOutputTokens: number;
  client?: GeminiModelClient;
}

export class GeminiProvider implements AIProvider {
  private readonly client: GeminiModelClient;
  private readonly model: string;
  private readonly maxOutputTokens: number;

  constructor(options: GeminiProviderOptions) {
    const model = options.model.trim();
    if (!model) {
      throw new AIProviderError(
        "AI_CONFIGURATION_ERROR",
        "Gemini model is not configured.",
      );
    }
    if (!Number.isInteger(options.maxOutputTokens) || options.maxOutputTokens < 1) {
      throw new AIProviderError(
        "AI_CONFIGURATION_ERROR",
        "AI maximum output tokens must be a positive integer.",
      );
    }

    this.model = model;
    this.maxOutputTokens = options.maxOutputTokens;

    if (options.client) {
      this.client = options.client;
      return;
    }

    const apiKey = options.apiKey?.trim();
    if (!apiKey) {
      throw new AIProviderError(
        "AI_CONFIGURATION_ERROR",
        "Gemini API key is not configured.",
      );
    }

    this.client = new GoogleGenAI({ apiKey }).models;
  }

  async generate(request: AIProviderRequest): Promise<AIGenerationResponse> {
    const contents = convertMessages(request.messages);

    if (request.signal?.aborted) {
      throw new AIProviderError(
        "AI_PROVIDER_ABORTED",
        "Gemini generation was cancelled.",
      );
    }

    const generationConfig: GenerateContentConfig = {};
    generationConfig.systemInstruction = request.systemInstruction;
    generationConfig.maxOutputTokens = this.maxOutputTokens;
    if (request.signal) {
      generationConfig.abortSignal = request.signal;
    }

    try {
      const response = await this.client.generateContent({
        model: this.model,
        contents,
        config: generationConfig,
      });
      const text = response.text?.trim();

      if (!text) {
        throw new AIProviderError(
          "AI_PROVIDER_EMPTY_RESPONSE",
          "Gemini returned no text content.",
        );
      }

      return {
        text,
        metadata: {
          provider: "gemini",
          model: response.modelVersion?.trim() || this.model,
        },
      };
    } catch (error: unknown) {
      if (error instanceof AIProviderError) {
        throw error;
      }
      if (request.signal?.aborted) {
        throw new AIProviderError(
          "AI_PROVIDER_ABORTED",
          "Gemini generation was cancelled.",
        );
      }
      throw new AIProviderError(
        "AI_PROVIDER_REQUEST_FAILED",
        "Gemini generation request failed.",
        getGeminiErrorDiagnostics(error, this.model),
      );
    }
  }
}

function getGeminiErrorDiagnostics(
  error: unknown,
  model: string,
): AIProviderErrorDiagnostics {
  const errorName = error instanceof Error
    ? getSafeDiagnosticToken(error.name)
    : undefined;
  const errorObject =
    typeof error === "object" && error !== null ? error : undefined;
  const status = errorObject && "status" in errorObject
    ? errorObject.status
    : errorObject && "statusCode" in errorObject
      ? errorObject.statusCode
      : undefined;
  const sdkCode = errorObject && "code" in errorObject
    ? errorObject.code
    : undefined;

  return {
    provider: "gemini",
    model,
    errorName,
    httpStatus:
      typeof status === "number" &&
      Number.isInteger(status) &&
      status >= 100 &&
      status <= 599
        ? status
        : undefined,
    sdkCode:
      typeof sdkCode === "number" && Number.isFinite(sdkCode)
        ? sdkCode
        : typeof sdkCode === "string"
          ? getSafeDiagnosticToken(sdkCode)
          : undefined,
  };
}

function getSafeDiagnosticToken(value: string): string | undefined {
  return /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(value) ? value : undefined;
}

function convertMessages(messages: readonly AIMessage[]): Content[] {
  if (messages.some((message) => !message.content.trim())) {
    throw new AIProviderError(
      "AI_INVALID_INPUT",
      "AI messages must contain non-empty text.",
    );
  }

  const contents = messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));

  if (contents.length === 0) {
    throw new AIProviderError(
      "AI_INVALID_INPUT",
      "At least one user message is required.",
    );
  }

  return contents;
}
