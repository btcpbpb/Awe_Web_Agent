import type { LlmConfig } from "../core/types.js";
import { LlmError, type LlmCompletionOptions, type LlmProvider } from "./provider.js";

/**
 * OpenAI-compatible chat completions provider. Covers `openai` and `local`
 * (any OpenAI-compatible endpoint) by varying the baseUrl.
 */
export class OpenAiCompatibleProvider implements LlmProvider {
  readonly name: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(config: LlmConfig) {
    this.name = config.provider;
    if (!config.apiKey) {
      throw new LlmError(`provider=${config.provider} 需要配置 apiKey（不进行静默回退）`);
    }
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? "https://api.openai.com/v1").replace(/\/$/, "");
    this.model = config.model ?? "gpt-4o-mini";
  }

  async complete(prompt: string, options: LlmCompletionOptions = {}): Promise<string> {
    const messages: { role: string; content: string }[] = [];
    if (options.system) messages.push({ role: "system", content: options.system });
    messages.push({ role: "user", content: prompt });
    const body: Record<string, unknown> = {
      model: this.model,
      messages,
      temperature: options.temperature ?? 0.1,
    };
    if (options.maxTokens) body.max_tokens = options.maxTokens;
    if (options.json) body.response_format = { type: "json_object" };
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
      });
    } catch (err) {
      throw new LlmError(`调用 ${this.name} 端点失败: ${(err as Error).message}`);
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new LlmError(`${this.name} 返回 ${res.status}: ${detail.slice(0, 300)}`);
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new LlmError(`${this.name} 响应缺少内容`);
    return content;
  }
}

/** Anthropic Messages API provider. */
export class AnthropicProvider implements LlmProvider {
  readonly name = "anthropic";
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(config: LlmConfig) {
    if (!config.apiKey) {
      throw new LlmError("provider=anthropic 需要配置 apiKey（不进行静默回退）");
    }
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? "https://api.anthropic.com").replace(/\/$/, "");
    this.model = config.model ?? "claude-3-5-sonnet-latest";
  }

  async complete(prompt: string, options: LlmCompletionOptions = {}): Promise<string> {
    const body: Record<string, unknown> = {
      model: this.model,
      max_tokens: options.maxTokens ?? 4096,
      temperature: options.temperature ?? 0.1,
      messages: [{ role: "user", content: prompt }],
    };
    if (options.system) body.system = options.system;
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/v1/messages`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(body),
      });
    } catch (err) {
      throw new LlmError(`调用 anthropic 端点失败: ${(err as Error).message}`);
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new LlmError(`anthropic 返回 ${res.status}: ${detail.slice(0, 300)}`);
    }
    const data = (await res.json()) as { content?: { text?: string }[] };
    const content = data.content?.map((c) => c.text ?? "").join("");
    if (!content) throw new LlmError("anthropic 响应缺少内容");
    return content;
  }
}
