import type { CanonicalCase } from "../types.js";

function sourceLabel(c: CanonicalCase): string {
  if (c.source.type === "excel") return `excel ${c.source.file ?? ""}:第${c.source.row ?? "?"}行`;
  return "natural_language";
}

/** Human-readable, structured rendering of parsed cases for pre-execution review. */
export function presentCases(cases: CanonicalCase[]): string {
  const lines: string[] = [];
  lines.push(`解析得到 ${cases.length} 条用例：`);
  for (const c of cases) {
    const flag = c.executable ? "" : "  [不可执行]";
    lines.push("");
    lines.push(`▶ ${c.id} | ${c.module} | ${c.title} | ${c.priority}${flag}`);
    lines.push(`  来源: ${sourceLabel(c)}`);
    lines.push(`  测试URL: ${c.baseUrl || "(未提供)"}`);
    if (c.preconditions.length) {
      lines.push(`  前置条件:`);
      c.preconditions.forEach((p) => lines.push(`    - ${p}`));
    }
    lines.push(`  步骤:`);
    c.steps.forEach((s) => {
      const intent = s.action
        ? ` [${s.action.kind}${s.action.target ? `: ${s.action.target}` : ""}]`
        : "";
      lines.push(`    ${s.index}. ${s.description}${intent}`);
    });
    lines.push(`  预期:`);
    c.expected.forEach((e) => {
      const intent = e.assertion
        ? ` [${e.assertion.kind}${e.assertion.value ? `: ${e.assertion.value}` : ""}]`
        : "";
      lines.push(`    ${e.index}. ${e.description}${intent}`);
    });
    if (!c.executable && c.validationErrors) {
      lines.push(`  校验错误:`);
      c.validationErrors.forEach((v) => lines.push(`    ! ${v}`));
    }
  }
  return lines.join("\n");
}

/** Compact JSON-friendly view of cases for structured consumption. */
export function casesToSummary(cases: CanonicalCase[]) {
  return cases.map((c) => ({
    id: c.id,
    module: c.module,
    title: c.title,
    priority: c.priority,
    executable: c.executable,
    source: c.source,
    steps: c.steps.map((s) => s.description),
    expected: c.expected.map((e) => e.description),
    validationErrors: c.validationErrors,
  }));
}
