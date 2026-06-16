import type { LlmProvider } from "../llm/provider.js";
import type {
  CanonicalCase,
  EnvironmentInfo,
  RunConfig,
  RunResult,
} from "./types.js";
import type {
  CoreEngine,
  GenerateResult,
  GeneratedScript,
  ParseInput,
} from "./engine.js";
import { checkReadiness as runReadiness } from "./readiness/orchestrator.js";
import { enrichCasesSemantics } from "./parsing/semantics.js";
import { parseExcel } from "./parsing/excel.js";
import { parseNaturalLanguage } from "./parsing/naturalLanguage.js";
import { ensurePageObject } from "./pageobject/generate.js";
import { pageKeyFromUrl } from "./pageobject/repository.js";
import { validateGenerated, writeSpec } from "./scriptgen/generate.js";
import { executeTests, summarize } from "./execution/runner.js";
import { buildReport as assembleReport } from "./reporting/report.js";
import type { PageObjectImport } from "./scriptgen/template.js";

export interface EngineOptions {
  onProgress?: (msg: string) => void;
}

export class DefaultEngine implements CoreEngine {
  private lastEnvironment?: EnvironmentInfo;

  constructor(
    private readonly provider: LlmProvider,
    private readonly options: EngineOptions = {},
  ) {}

  private log(msg: string): void {
    this.options.onProgress?.(msg);
  }

  async parseCases(input: ParseInput): Promise<CanonicalCase[]> {
    let cases: CanonicalCase[] = [];
    if (input.excelPath) {
      this.log(`解析 Excel: ${input.excelPath}`);
      cases = parseExcel(input.excelPath);
    } else if (input.naturalLanguage) {
      this.log("解析自然语言用例 ...");
      cases = [await parseNaturalLanguage(input.naturalLanguage, this.provider)];
    } else {
      throw new Error("parseCases 需要 excelPath 或 naturalLanguage 之一");
    }
    this.log("LLM 语义化步骤/预期 ...");
    return enrichCasesSemantics(cases, this.provider, (m) => this.log(m));
  }

  async checkReadiness(config: RunConfig): Promise<EnvironmentInfo> {
    const env = await runReadiness(config, { onProgress: (m) => this.log(m) });
    this.lastEnvironment = env;
    return env;
  }

  async generateScripts(cases: CanonicalCase[], config: RunConfig): Promise<GenerateResult> {
    const scripts: GeneratedScript[] = [];
    const skipped: GenerateResult["skipped"] = [];
    for (const c of cases) {
      if (!c.executable) {
        skipped.push({ case: c, reason: (c.validationErrors ?? ["用例不可执行"]).join("; ") });
        continue;
      }
      let po: PageObjectImport | undefined;
      try {
        const ensured = await ensurePageObject(c.baseUrl, config, this.provider, {
          onProgress: (m) => this.log(m),
        });
        po = { className: ensured.className, importPath: `../page-objects/${ensured.key}.po.js` };
      } catch (err) {
        // Fall back to generic BasePage wrappers when probing/PO generation
        // isn't possible (offline env or LLM unavailable).
        this.log(
          `用例 ${c.id} 未能生成专用 Page Object（回退到通用封装）: ${(err as Error).message}`,
        );
        void pageKeyFromUrl; // key still derivable later if needed
      }
      const specPath = await writeSpec(c, config, po);
      scripts.push({ case: c, specPath });
      this.log(`生成脚本: ${specPath}`);
    }
    const workDir = config.workDir ?? process.cwd();
    this.log("编译校验生成的脚本 ...");
    const validation = await validateGenerated(workDir);
    if (!validation.ok) {
      this.log(`脚本编译校验未通过（将继续执行，请检查）:\n${validation.output.slice(0, 600)}`);
    } else {
      this.log("脚本编译校验通过");
    }
    return { scripts, skipped };
  }

  async runTests(scripts: GeneratedScript[], config: RunConfig): Promise<RunResult> {
    const { cases } = await executeTests(scripts, config, { onProgress: (m) => this.log(m) });
    const summary = summarize(cases);
    const failures = cases.filter((c) => c.status === "failed");
    const environment: EnvironmentInfo = this.lastEnvironment ?? {
      baseUrl: config.baseUrl,
      loginUrl: config.loginUrl ?? config.baseUrl,
      checkedAt: new Date().toISOString(),
      readinessOk: true,
      checks: [],
    };
    return {
      summary,
      environmentOk: environment.readinessOk,
      environment,
      failures,
      cases,
    };
  }

  async buildReport(result: RunResult, config: RunConfig): Promise<RunResult> {
    return assembleReport(result, config, { onProgress: (m) => this.log(m) });
  }

  /** Build a RunResult for an aborted run when readiness failed. */
  buildUnavailableResult(environment: EnvironmentInfo): RunResult {
    const empty: RunResult["cases"] = [];
    return {
      summary: { total: 0, passed: 0, failed: 0, skipped: 0 },
      environmentOk: false,
      environment,
      failures: empty,
      cases: empty,
    };
  }
}
