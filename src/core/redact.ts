import type { RunConfig } from "./types.js";

const MASK = "***";

/** Collect the secret values that must never appear in reports/JSON output. */
export function collectSecrets(config: RunConfig): string[] {
  const secrets = new Set<string>();
  if (config.admin?.password) secrets.add(config.admin.password);
  if (config.llm?.apiKey) secrets.add(config.llm.apiKey);
  return [...secrets].filter((s) => s.length > 0);
}

/** Replace every occurrence of the given secrets in a string with a mask. */
export function redactString(text: string, secrets: string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (!secret) continue;
    out = out.split(secret).join(MASK);
  }
  return out;
}

/**
 * Deep-redact an arbitrary JSON-serializable value: masks any string equal to a
 * known secret, masks values of obviously-sensitive keys (password/apiKey/token),
 * and rewrites substrings of any string that contain a secret.
 */
export function redactValue<T>(value: T, secrets: string[]): T {
  const sensitiveKey = /(password|apikey|api_key|token|secret|authorization)/i;
  const walk = (input: unknown): unknown => {
    if (typeof input === "string") {
      return redactString(input, secrets);
    }
    if (Array.isArray(input)) {
      return input.map(walk);
    }
    if (input && typeof input === "object") {
      const result: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(input)) {
        if (sensitiveKey.test(key) && typeof val === "string" && val.length > 0) {
          result[key] = MASK;
        } else {
          result[key] = walk(val);
        }
      }
      return result;
    }
    return input;
  };
  return walk(value) as T;
}

/** Produce a redacted, safe-to-log copy of the run config. */
export function redactConfig(config: RunConfig): RunConfig {
  const secrets = collectSecrets(config);
  return redactValue(config, secrets);
}
