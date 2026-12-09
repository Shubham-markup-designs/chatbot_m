import { config } from "../../config/env.js";
import {
  createAIProvider,
} from "./ai.factory.js";
import type {
  AIProvider,
  AIGenerationRequest,
  AIGenerationResponse,
} from "./ai.interface.js";

export const TRUSTED_SYSTEM_INSTRUCTION =
  "You are GlassChat's AI assistant. Answer helpfully, clearly, and concisely.";

export class AIService {
  constructor(
    private readonly provider: AIProvider = createAIProvider(config),
  ) {}

  generate(request: AIGenerationRequest): Promise<AIGenerationResponse> {
    return this.provider.generate({
      ...request,
      systemInstruction: TRUSTED_SYSTEM_INSTRUCTION,
    });
  }
}
