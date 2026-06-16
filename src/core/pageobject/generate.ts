import type { LlmProvider } from "../../llm/provider.js";
import type { RunConfig } from "../types.js";
import { probePage, type ProbeResult } from "./probe.js";
import {
  classNameFromKey,
  PageObjectRepository,
  pageKeyFromUrl,
  poFilePath,
} from "./repository.js";

export interface EnsurePageObjectResult {
  key: string;
  className: string;
  path: string;
  reused: boolean;
}

export interface EnsureOptions {
  /** Re-probe and merge into an existing PO instead of reusing as-is. */
  augment?: boolean;
  onProgress?: (msg: string) => void;
}

const CONVENTIONS = `生成规范：
- 文件为 TypeScript，导出一个类，且 \`extends BasePage\`（从 "./base.js" 导入）。
- 通过构造继承的 this.page 使用 Playwright 定位，优先 getByRole / getByLabel / getByPlaceholder / getByText，避免脆弱的 CSS/XPath。
- 操作方法复用基类封装：safeClick / fillInput / waitForLoad / expectContainsText / expectUrlContains / expectVisible。
- 为页面主要可交互元素提供语义化方法（如 clickXxx、fillXxx、gotoPage）。
- 不要在类外写可执行代码；只输出该类与必要的 import。
- 仅输出 TypeScript 代码，不要 Markdown 说明。`;

function elementsDigest(probe: ProbeResult): string {
  return probe.elements
    .map((e) => {
      const parts = [
        e.tag + (e.type ? `[type=${e.type}]` : ""),
        e.role ? `role=${e.role}` : "",
        e.text ? `text="${e.text}"` : "",
        e.name ? `name=${e.name}` : "",
        e.id ? `id=${e.id}` : "",
        e.placeholder ? `placeholder="${e.placeholder}"` : "",
        e.ariaLabel ? `aria-label="${e.ariaLabel}"` : "",
      ].filter(Boolean);
      return "- " + parts.join(" ");
    })
    .join("\n");
}

function buildGeneratePrompt(probe: ProbeResult, className: string, pagePath: string): string {
  return `请基于真实探查到的页面元素，生成一个 Page Object 类 \`${className}\`。

页面 URL: ${probe.url}
页面标题: ${probe.title}
页面路径(用于 goto): ${pagePath}

探查到的可交互元素：
${elementsDigest(probe) || "(未采集到可交互元素)"}

${CONVENTIONS}

类应包含一个 \`async goto()\` 方法导航到该页面路径。`;
}

function buildMergePrompt(existing: string, probe: ProbeResult, className: string): string {
  return `已存在以下 Page Object（请保留其全部既有方法，按需增量补充新元素的方法，读-合并-写）：

\`\`\`ts
${existing}
\`\`\`

最新探查到的页面元素：
${elementsDigest(probe)}

请输出合并后的完整 \`${className}\` 类代码（保留既有内容，新增缺失的元素方法）。
${CONVENTIONS}`;
}

function cleanCode(text: string): string {
  const fence = text.match(/```(?:ts|typescript)?\s*([\s\S]*?)```/i);
  let code = (fence ? fence[1] : text).trim();
  // Guarantee the BasePage import is present.
  if (!/from\s+["']\.\/base(\.js)?["']/.test(code)) {
    code = `import { BasePage } from "./base.js";\n${code}`;
  }
  return code + "\n";
}

/**
 * Ensure a Page Object exists for the given target URL: reuse if present,
 * otherwise probe the live page and generate one. With `augment`, re-probe and
 * merge into the existing PO (read-merge-write).
 */
export async function ensurePageObject(
  targetUrl: string,
  config: RunConfig,
  provider: LlmProvider,
  options: EnsureOptions = {},
): Promise<EnsurePageObjectResult> {
  const workDir = config.workDir ?? process.cwd();
  const repo = new PageObjectRepository(workDir);
  const absolute = /^https?:\/\//i.test(targetUrl)
    ? targetUrl
    : new URL(targetUrl || "/", config.baseUrl).toString();
  const key = pageKeyFromUrl(absolute);
  const className = classNameFromKey(key);
  const pagePath = relativePath(config.baseUrl, absolute);

  if (repo.has(key) && !options.augment) {
    options.onProgress?.(`复用已有 Page Object: ${key}`);
    return { key, className, path: poFilePath(workDir, key), reused: true };
  }

  options.onProgress?.(`探查页面并生成 Page Object: ${key}`);
  const probe = await probePage(absolute, config);
  const existing = options.augment ? await repo.read(key) : undefined;
  const prompt = existing
    ? buildMergePrompt(existing, probe, className)
    : buildGeneratePrompt(probe, className, pagePath);
  const raw = await provider.complete(prompt, {
    system: "你是资深测试自动化工程师，擅长 Playwright Page Object 设计。",
  });
  const source = cleanCode(raw);
  const path = await repo.write(key, source);
  return { key, className, path, reused: false };
}

function relativePath(baseUrl: string, absolute: string): string {
  try {
    const b = new URL(baseUrl);
    const a = new URL(absolute);
    if (a.origin === b.origin) return a.pathname + a.search;
    return absolute;
  } catch {
    return absolute;
  }
}
