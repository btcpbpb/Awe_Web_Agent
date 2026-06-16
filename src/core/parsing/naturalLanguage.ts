import { completeJson } from "../../llm/provider.js";
import type { LlmProvider } from "../../llm/provider.js";
import type { CanonicalCase } from "../types.js";
import { generateCaseId, toExpectations, toSteps } from "./canonical.js";
import { normalizePriority } from "./normalize.js";

const SYSTEM_PROMPT = `你是测试用例结构化助手。把用户给出的自然语言测试用例解析为结构化字段。
- 保留人类可读的步骤与预期描述（用于报告展示）。
- baseUrl 如果用户未明确给出，留空字符串。
- 仅返回 JSON，不要额外解释。`;

interface NlResponse {
  module?: string;
  title?: string;
  priority?: string;
  baseUrl?: string;
  preconditions?: string[];
  steps?: string[];
  expected?: string[];
}

function buildPrompt(text: string, defaultBaseUrl?: string): string {
  return `自然语言用例:
"""
${text}
"""

请返回如下结构的 JSON（缺失字段用空字符串或空数组）:
{
  "module": "所属模块",
  "title": "用例标题",
  "priority": "P0|P1|P2|P3 或 高/中/低",
  "baseUrl": "${defaultBaseUrl ?? ""}",
  "preconditions": ["前置条件1"],
  "steps": ["步骤1", "步骤2"],
  "expected": ["预期1"]
}`;
}

/**
 * Parse a single natural-language case description into a Canonical Case via the
 * LLM, auto-generating an id and tagging the source.
 */
export async function parseNaturalLanguage(
  text: string,
  provider: LlmProvider,
  defaultBaseUrl?: string,
): Promise<CanonicalCase> {
  const res = await completeJson<NlResponse>(provider, buildPrompt(text, defaultBaseUrl), {
    system: SYSTEM_PROMPT,
  });
  const steps = (res.steps ?? []).map((s) => String(s).trim()).filter(Boolean);
  const expected = (res.expected ?? []).map((s) => String(s).trim()).filter(Boolean);
  const preconditions = (res.preconditions ?? [])
    .map((s) => String(s).trim())
    .filter((s) => s && s !== "无");
  const baseUrl = (res.baseUrl ?? defaultBaseUrl ?? "").trim();
  const validationErrors: string[] = [];
  if (steps.length === 0) validationErrors.push("未能从自然语言解析出测试步骤");
  if (!baseUrl) validationErrors.push("未能确定测试URL（请在用例中说明或提供 baseUrl）");
  return {
    id: generateCaseId("NL"),
    module: (res.module ?? "自然语言用例").trim() || "自然语言用例",
    title: (res.title ?? text.slice(0, 40)).trim() || "自然语言用例",
    priority: normalizePriority(res.priority),
    baseUrl,
    preconditions,
    steps: toSteps(steps),
    expected: toExpectations(expected),
    source: { type: "natural_language", raw: text },
    executable: validationErrors.length === 0,
    validationErrors: validationErrors.length > 0 ? validationErrors : undefined,
  };
}
