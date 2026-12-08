import { config } from "../../config/env.js";
import {
  createAIProvider,
} from "./ai.factory.js";
import type {
  AIProvider,
  AIGenerationRequest,
  AIGenerationResponse,
} from "./ai.interface.js";

export class AIService {
  constructor(
    private readonly provider: AIProvider = createAIProvider(config),
  ) {}

  generate(request: AIGenerationRequest): Promise<AIGenerationResponse> {
    return this.provider.generate(request);
  }
}
