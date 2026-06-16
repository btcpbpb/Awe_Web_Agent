import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { LlmConfig, LlmProviderType, RunConfig } from "./types.js";

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

const VALID_PROVIDERS: LlmProviderType[] = ["cursor", "openai", "anthropic", "local"];

export interface ConfigOverrides {
  baseUrl?: string;
  loginUrl?: string;
  adminUsername?: string;
  adminPassword?: string;
  provider?: LlmProviderType;
  model?: string;
  apiKey?: string;
  llmBaseUrl?: string;
  headless?: boolean;
  workDir?: string;
}

/** Expand `${ENV_VAR}` placeholders inside any string value using process.env. */
function expandEnv<T>(value: T): T {
  const walk = (input: unknown): unknown => {
    if (typeof input === "string") {
      return input.replace(/\$\{([A-Z0-9_]+)\}/gi, (_m, name: string) => process.env[name] ?? "");
    }
    if (Array.isArray(input)) return input.map(walk);
    if (input && typeof input === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(input)) out[k] = walk(v);
      return out;
    }
    return input;
  };
  return walk(value) as T;
}

/** Load and validate a RunConfig from an optional JSON file plus CLI overrides. */
export async function loadConfig(
  configPath?: string,
  overrides: ConfigOverrides = {},
): Promise<RunConfig> {
  let raw: Record<string, any> = {};
  if (configPath) {
    let text: string;
    try {
      text = await readFile(resolve(configPath), "utf8");
    } catch {
      throw new ConfigError(`无法读取配置文件: ${configPath}`);
    }
    try {
      raw = JSON.parse(text);
    } catch {
      throw new ConfigError(`配置文件不是合法 JSON: ${configPath}`);
    }
    raw = expandEnv(raw);
  }

  const admin = (raw.admin ?? {}) as Partial<RunConfig["admin"]>;
  const llmRaw = (raw.llm ?? {}) as Partial<LlmConfig>;
  const baseUrl = overrides.baseUrl ?? raw.baseUrl;
  const loginUrl = overrides.loginUrl ?? raw.loginUrl;
  const username = overrides.adminUsername ?? admin.username;
  const password = overrides.adminPassword ?? admin.password;
  const provider = (overrides.provider ?? llmRaw.provider ?? "cursor") as LlmProviderType;
  const llm: LlmConfig = {
    provider,
    model: overrides.model ?? llmRaw.model,
    apiKey: overrides.apiKey ?? llmRaw.apiKey,
    baseUrl: overrides.llmBaseUrl ?? llmRaw.baseUrl,
    command: llmRaw.command,
  };
  const config: RunConfig = {
    baseUrl: baseUrl ?? "",
    loginUrl,
    admin: { username: username ?? "", password: password ?? "" },
    llm,
    headless: overrides.headless ?? raw.headless ?? true,
    workDir: overrides.workDir ?? raw.workDir ?? process.cwd(),
  };
  validateConfig(config);
  return config;
}

export function validateConfig(config: RunConfig): void {
  const errors: string[] = [];
  if (!config.baseUrl) errors.push("缺少 baseUrl（被测站点根地址）");
  if (!config.admin.username) errors.push("缺少 admin.username（管理员账号）");
  if (!config.admin.password) errors.push("缺少 admin.password（管理员密码）");
  if (!VALID_PROVIDERS.includes(config.llm.provider)) {
    errors.push(`无效的 llm.provider: ${config.llm.provider}（可选: ${VALID_PROVIDERS.join(", ")}）`);
  }
  if (errors.length > 0) {
    throw new ConfigError(`运行配置校验失败:\n  - ${errors.join("\n  - ")}`);
  }
}

/** The login URL to use, defaulting to baseUrl when not explicitly set. */
export function effectiveLoginUrl(config: RunConfig): string {
  return config.loginUrl ?? config.baseUrl;
}
