import type { LlmConfig } from "../core/types.js";
import { AnthropicProvider, OpenAiCompatibleProvider } from "./external.js";
import { CursorProvider } from "./cursor.js";
import { LlmError, type LlmProvider } from "./provider.js";

/**
 * Select the LLM provider from config. Default is `cursor`. When an external
 * provider is selected, required fields are validated up front and a clear
 * error is raised — never a silent fallback (spec: llm-provider).
 */
export function createProvider(config: LlmConfig): LlmProvider {
  switch (config.provider) {
    case "cursor":
      return new CursorProvider(config);
    case "openai":
    case "local":
      return new OpenAiCompatibleProvider(config);
    case "anthropic":
      return new AnthropicProvider(config);
    default:
      throw new LlmError(
        `未知的 llm.provider: ${String(config.provider)}（可选: cursor, openai, anthropic, local）`,
      );
  }
}
