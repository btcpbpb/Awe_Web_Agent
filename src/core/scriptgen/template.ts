import type {
  CanonicalCase,
  CaseExpectation,
  CaseStep,
  Priority,
  StepAction,
} from "../types.js";

export interface PageObjectImport {
  className: string;
  /** Import specifier relative to the generated spec, e.g. "../page-objects/x.po.js". */
  importPath: string;
}

const lit = (s: string | undefined): string => JSON.stringify(s ?? "");

function severityForPriority(p: Priority): string {
  switch (p) {
    case "P0":
      return "blocker";
    case "P1":
      return "critical";
    case "P2":
      return "normal";
    case "P3":
      return "minor";
    default:
      return "normal";
  }
}

/** Extract a likely target string: text inside quotes/brackets, else the whole text. */
function extractTarget(desc: string): string {
  const m = desc.match(/[「『“"']([^」』”"']{1,40})[」』”"']/);
  return (m ? m[1] : desc).trim();
}

/** Heuristic action inference when the LLM did not enrich the step. */
function inferAction(desc: string): StepAction {
  if (/登录|登入|sign\s*in|log\s*in/i.test(desc)) return { kind: "login" };
  if (/打开|进入|访问|跳转|导航|open|navigate|goto/i.test(desc)) return { kind: "navigate", target: desc };
  if (/新建|创建|新增|添加|create|add/i.test(desc)) return { kind: "create", target: extractTarget(desc) };
  if (/输入|填写|录入|input|fill|type/i.test(desc)) return { kind: "input", target: extractTarget(desc) };
  if (/选择|勾选|下拉|select|choose/i.test(desc)) return { kind: "select", target: extractTarget(desc) };
  if (/点击|单击|按下|click|press|tap/i.test(desc)) return { kind: "click", target: extractTarget(desc) };
  if (/等待|wait/i.test(desc)) return { kind: "wait" };
  return { kind: "custom", target: extractTarget(desc) };
}

function stepToCode(step: CaseStep): string[] {
  const action = step.action ?? inferAction(step.description);
  const target = action.target ?? step.description;
  switch (action.kind) {
    case "login":
      return ["await login(page);"];
    case "navigate":
      return ["await po.goto();"];
    case "input":
      return [
        `await po.fillByLabel(${lit(target)}, ${action.value ? lit(action.value) : `uniqueName("val")`});`,
      ];
    case "click":
    case "select":
      return [`await po.clickByText(${lit(target)});`];
    case "create": {
      return [
        `const createdName = uniqueName("data");`,
        `await po.fillByLabel(${lit(action.target ?? "名称")}, createdName);`,
        `await po.clickByText("保存");`,
      ];
    }
    case "wait":
      return ["await po.waitForLoad();"];
    default:
      return ["await po.waitForLoad();"];
  }
}

function expectationToCode(exp: CaseExpectation): string {
  const a = exp.assertion;
  const target = a?.value ?? extractTarget(exp.description);
  switch (a?.kind) {
    case "urlContains":
      return `await po.expectUrlContains(${lit(target)});`;
    case "visible":
      return `await po.expectVisibleText(${lit(target)});`;
    case "containsText":
      return `await po.expectContainsText(${lit(target)});`;
    default:
      if (/url|地址|跳转/i.test(exp.description) && a?.value) {
        return `await po.expectUrlContains(${lit(target)});`;
      }
      return `await po.expectContainsText(${lit(target)});`;
  }
}

function indent(lines: string[], spaces: number): string {
  const pad = " ".repeat(spaces);
  return lines.map((l) => (l ? pad + l : l)).join("\n");
}

/**
 * Build a standard Playwright .spec.ts for one Canonical Case:
 * - exactly one test()
 * - admin re-login as the case's initial state
 * - each step wrapped in test.step('<human readable>', ...)
 * - operations via Page Object methods (no raw locators in the test)
 * - expectations turned into expect-backed assertions (multiple supported)
 */
export function buildSpecSource(c: CanonicalCase, po?: PageObjectImport): string {
  const poClass = po?.className ?? "BasePage";
  const imports = [
    `import { test } from "@playwright/test";`,
    `import { label, parameter, severity } from "allure-js-commons";`,
    `import { login, uniqueName } from "../page-objects/common.js";`,
    `import { BasePage } from "../page-objects/base.js";`,
  ];
  if (po) {
    imports.push(`import { ${po.className} } from ${lit(po.importPath)};`);
  }
  const sourceLabel =
    c.source.type === "excel"
      ? `excel:${c.source.file ?? ""}:行${c.source.row ?? "?"}`
      : "natural_language";
  const metadata = [
    `await label("feature", ${lit(c.module)});`,
    `await label("module", ${lit(c.module)});`,
    `await severity(${lit(severityForPriority(c.priority))});`,
    `await parameter("caseId", ${lit(c.id)});`,
    `await parameter("priority", ${lit(c.priority)});`,
    `await parameter("source", ${lit(sourceLabel)});`,
  ];
  const stepBlocks: string[] = [];
  // Preconditions block (admin login is always the initial state).
  const preLines = ["await login(page);"];
  for (const p of c.preconditions) {
    preLines.push(`// 前置: ${p.replace(/\n/g, " ")}`);
  }
  stepBlocks.push(
    `await test.step(${lit("前置: 管理员登录")}, async () => {\n${indent(preLines, 4)}\n  });`,
  );
  for (const step of c.steps) {
    const body = stepToCode(step);
    stepBlocks.push(
      `await test.step(${lit(`${step.index}. ${step.description}`)}, async () => {\n${indent(body, 4)}\n  });`,
    );
  }
  if (c.expected.length > 0) {
    const assertions = c.expected.map(
      (e) => `// 预期: ${e.description.replace(/\n/g, " ")}\n${expectationToCode(e)}`,
    );
    const flat = assertions.join("\n");
    stepBlocks.push(
      `await test.step(${lit("校验预期结果")}, async () => {\n${indent(flat.split("\n"), 4)}\n  });`,
    );
  }
  const testTitle = `${c.id} | ${c.module} | ${c.title}`;
  return `${imports.join("\n")}

// Auto-generated by web-test-execution-agent. Source: ${sourceLabel}
test(${lit(testTitle)}, async ({ page }) => {
${indent(metadata, 2)}

  const po = new ${poClass}(page);

${indent(stepBlocks, 2)}
});
`;
}
