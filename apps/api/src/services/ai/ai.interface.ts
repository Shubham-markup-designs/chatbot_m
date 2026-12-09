export type AIMessageRole = "user" | "assistant";

export interface AIMessage {
  role: AIMessageRole;
  content: string;
}

export interface AIGenerationRequest {
  messages: readonly AIMessage[];
  signal?: AbortSignal;
}

export interface AIProviderRequest extends AIGenerationRequest {
  systemInstruction: string;
}

export interface AIGenerationResponse {
  text: string;
  metadata: {
    provider: string;
    model: string;
  };
}

export interface AIProvider {
  generate(request: AIProviderRequest): Promise<AIGenerationResponse>;
}

export type AIProviderErrorCode =
  | "AI_PROVIDER_NOT_CONFIGURED"
  | "AI_PROVIDER_UNSUPPORTED"
  | "AI_CONFIGURATION_ERROR"
  | "AI_INVALID_INPUT"
  | "AI_PROVIDER_REQUEST_FAILED"
  | "AI_PROVIDER_EMPTY_RESPONSE"
  | "AI_PROVIDER_ABORTED";

export interface AIProviderErrorDiagnostics {
  provider?: string | undefined;
  model?: string | undefined;
  errorName?: string | undefined;
  httpStatus?: number | undefined;
  sdkCode?: string | number | undefined;
}

export class AIProviderError extends Error {
  constructor(
    public readonly code: AIProviderErrorCode,
    message: string,
    public readonly diagnostics?: AIProviderErrorDiagnostics,
  ) {
    super(message);
    this.name = "AIProviderError";
  }
}
