import { completeJson } from "../../llm/provider.js";
import type { LlmProvider } from "../../llm/provider.js";
import type { AssertionIntent, CanonicalCase, StepAction } from "../types.js";

const STEP_KINDS = new Set<StepAction["kind"]>([
  "navigate",
  "login",
  "input",
  "click",
  "select",
  "create",
  "wait",
  "custom",
]);
const ASSERT_KINDS = new Set<AssertionIntent["kind"]>(["containsText", "urlContains", "visible", "custom"]);

const SYSTEM_PROMPT = `你是测试自动化助手。给定一条测试用例的步骤与预期结果，请推断每个步骤的语义动作意图，以及每个预期的断言意图。
- 步骤 kind 取值: navigate(打开页面/导航), login(登录), input(输入文本), click(点击), select(下拉/勾选), create(走UI创建数据), wait(等待), custom(其它)。
- 预期 kind 取值: containsText(页面包含文本), urlContains(URL 跳转包含), visible(元素可见), custom(其它)。
- target 用人类可读的元素/页面描述（不要写 CSS/XPath）。value 为输入或断言文本。
仅返回 JSON，不要额外解释。`;

interface SemanticsResponse {
  steps?: { index: number; kind?: string; target?: string; value?: string; note?: string }[];
  expected?: { index: number; kind?: string; value?: string; note?: string }[];
}

function buildPrompt(c: CanonicalCase): string {
  const steps = c.steps.map((s) => `  ${s.index}. ${s.description}`).join("\n");
  const expected = c.expected.map((e) => `  ${e.index}. ${e.description}`).join("\n");
  return `用例标题: ${c.title}
模块: ${c.module}
测试URL: ${c.baseUrl}
步骤:
${steps || "  (无)"}
预期结果:
${expected || "  (无)"}

请返回如下结构的 JSON:
{
  "steps": [{"index": 1, "kind": "navigate", "target": "登录页", "value": ""}],
  "expected": [{"index": 1, "kind": "containsText", "value": "登录成功"}]
}`;
}

function coerceStepAction(raw: { kind?: string; target?: string; value?: string; note?: string }): StepAction {
  const kind = (STEP_KINDS.has(raw.kind as StepAction["kind"]) ? raw.kind : "custom") as StepAction["kind"];
  return { kind, target: raw.target, value: raw.value, note: raw.note };
}

function coerceAssertion(raw: { kind?: string; value?: string; note?: string }): AssertionIntent {
  const kind = (
    ASSERT_KINDS.has(raw.kind as AssertionIntent["kind"]) ? raw.kind : "custom"
  ) as AssertionIntent["kind"];
  return { kind, value: raw.value, note: raw.note };
}

/**
 * Enrich a single case's steps/expected with semantic intents using the LLM.
 * On failure the case is returned unchanged (downstream generation has a
 * deterministic fallback), with the error surfaced via `onWarn`.
 */
export async function enrichCaseSemantics(
  c: CanonicalCase,
  provider: LlmProvider,
  onWarn?: (msg: string) => void,
): Promise<CanonicalCase> {
  if (!c.executable) return c;
  try {
    const res = await completeJson<SemanticsResponse>(provider, buildPrompt(c), {
      system: SYSTEM_PROMPT,
    });
    const stepMap = new Map((res.steps ?? []).map((s) => [s.index, s]));
    const expMap = new Map((res.expected ?? []).map((e) => [e.index, e]));
    return {
      ...c,
      steps: c.steps.map((s) => {
        const raw = stepMap.get(s.index);
        return raw ? { ...s, action: coerceStepAction(raw) } : s;
      }),
      expected: c.expected.map((e) => {
        const raw = expMap.get(e.index);
        return raw ? { ...e, assertion: coerceAssertion(raw) } : e;
      }),
    };
  } catch (err) {
    onWarn?.(`用例 ${c.id} 语义化失败，将使用启发式回退: ${(err as Error).message}`);
    return c;
  }
}

export async function enrichCasesSemantics(
  cases: CanonicalCase[],
  provider: LlmProvider,
  onWarn?: (msg: string) => void,
): Promise<CanonicalCase[]> {
  const out: CanonicalCase[] = [];
  for (const c of cases) {
    out.push(await enrichCaseSemantics(c, provider, onWarn));
  }
  return out;
}
