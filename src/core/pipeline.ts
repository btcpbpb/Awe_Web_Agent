import { createProvider } from "../llm/factory.js";
import { DefaultEngine } from "./defaultEngine.js";
import { presentCases } from "./parsing/present.js";
import type { ParseInput } from "./engine.js";
import type { RunConfig, RunResult } from "./types.js";

export interface PipelineOptions {
  onProgress?: (msg: string) => void;
  /** Stop after parsing and presenting cases (no execution). */
  parseOnly?: boolean;
}

export interface PipelineResult {
  result?: RunResult;
  /** True when the environment readiness gate failed and the run was aborted. */
  aborted: boolean;
}

/**
 * Full engine-level orchestration: parse → present → readiness gate → generate
 * → execute → report. Kept here (not in the CLI) so other shells reuse it.
 */
export async function runPipeline(
  input: ParseInput,
  config: RunConfig,
  options: PipelineOptions = {},
): Promise<PipelineResult> {
  const log = options.onProgress ?? ((): void => undefined);
  const provider = createProvider(config.llm);
  const engine = new DefaultEngine(provider, { onProgress: log });

  // 1. Parse + present.
  const cases = await engine.parseCases(input);
  log(presentCases(cases));
  if (options.parseOnly) {
    return { aborted: false };
  }

  // 2. Readiness gate (admin login probe is a required hard gate).
  log("开始环境准入检测 ...");
  const environment = await engine.checkReadiness(config);
  if (!environment.readinessOk) {
    log("环境准入失败：中止执行并产出「环境不可用」报告。");
    const unavailable = engine.buildUnavailableResult(environment);
    const reported = await engine.buildReport(unavailable, config);
    return { result: reported, aborted: true };
  }

  // 3. Generate scripts (probe + PO + spec).
  const { scripts, skipped } = await engine.generateScripts(cases, config);
  for (const s of skipped) {
    log(`跳过用例 ${s.case.id}: ${s.reason}`);
  }
  if (scripts.length === 0) {
    log("没有可执行的用例脚本。");
    const environmentResult = engine.buildUnavailableResult(environment);
    const reported = await engine.buildReport(
      { ...environmentResult, environmentOk: true, environment },
      config,
    );
    return { result: reported, aborted: false };
  }

  // 4. Execute.
  const runResult = await engine.runTests(scripts, config);

  // 5. Report.
  const reported = await engine.buildReport(runResult, config);
  return { result: reported, aborted: false };
}
