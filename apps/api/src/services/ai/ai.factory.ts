import { GeminiProvider } from "./providers/gemini.provider.js";
import {
  AIProviderError,
  type AIProvider,
} from "./ai.interface.js";

export interface AIProviderConfiguration {
  aiProvider: string | undefined;
  geminiApiKey: string | undefined;
  geminiModel: string | undefined;
}

export interface AIProviderFactoryOverrides {
  gemini?: (options: { apiKey: string; model: string }) => AIProvider;
}

export function createAIProvider(
  configuration: AIProviderConfiguration,
  overrides: AIProviderFactoryOverrides = {},
): AIProvider {
  if (!configuration.aiProvider) {
    throw new AIProviderError(
      "AI_PROVIDER_NOT_CONFIGURED",
      "AI provider is not configured.",
    );
  }

  if (configuration.aiProvider !== "gemini") {
    throw new AIProviderError(
      "AI_PROVIDER_UNSUPPORTED",
      "The configured AI provider is not supported.",
    );
  }

  const apiKey = configuration.geminiApiKey?.trim();
  const model = configuration.geminiModel?.trim();

  if (!apiKey) {
    throw new AIProviderError(
      "AI_CONFIGURATION_ERROR",
      "Gemini API key is not configured.",
    );
  }
  if (!model) {
    throw new AIProviderError(
      "AI_CONFIGURATION_ERROR",
      "Gemini model is not configured.",
    );
  }

  const options = { apiKey, model };
  return overrides.gemini
    ? overrides.gemini(options)
    : new GeminiProvider(options);
}
