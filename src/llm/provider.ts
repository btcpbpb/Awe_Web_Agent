// LLM Provider abstraction. Call sites (NL parsing, Page Object generation,
// script semantics) depend only on this interface, never on a concrete SDK.

export interface LlmCompletionOptions {
  /** System / instruction prompt. */
  system?: string;
  temperature?: number;
  maxTokens?: number;
  /** Hint that the response should be a single JSON value. */
  json?: boolean;
}

export interface LlmProvider {
  readonly name: string;
  complete(prompt: string, options?: LlmCompletionOptions): Promise<string>;
}

export class LlmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmError";
  }
}

/**
 * Extract a JSON value from a model response that may wrap it in prose or a
 * fenced code block, then parse it as T.
 */
export function parseJsonResponse<T>(text: string): T {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    // Fall back to the first balanced { } or [ ] span.
    const span = extractFirstJsonSpan(candidate) ?? extractFirstJsonSpan(trimmed);
    if (span) {
      return JSON.parse(span) as T;
    }
    throw new LlmError(`无法从模型响应解析 JSON:\n${text.slice(0, 500)}`);
  }
}

function extractFirstJsonSpan(text: string): string | undefined {
  const start = text.search(/[[{]/);
  if (start < 0) return undefined;
  const open = text[start];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return undefined;
}

/** Convenience helper: request JSON and parse the response into T. */
export async function completeJson<T>(
  provider: LlmProvider,
  prompt: string,
  options: LlmCompletionOptions = {},
): Promise<T> {
  const text = await provider.complete(prompt, { ...options, json: true });
  return parseJsonResponse<T>(text);
}
