import { spawn } from "node:child_process";
import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import type { GeneratedScript } from "../engine.js";
import type { CaseResult, RunConfig, RunSummary } from "../types.js";
import { generatedDir } from "../scriptgen/generate.js";
import { parseReport } from "./parseReport.js";
import { writeRunContext, type RunContextPaths } from "./runContext.js";

export interface ExecuteResult {
  cases: CaseResult[];
  playwrightExitCode: number;
}

export interface ExecuteOptions {
  onProgress?: (msg: string) => void;
}

/**
 * Execute the generated specs via the Playwright runner subprocess. Isolation
 * (independent context + per-test admin re-login + unique-named data creation)
 * is enforced by the spec template and playwright.config (workers=1, fresh page
 * fixture per test). Failures keep other cases running.
 */
export async function executeTests(
  scripts: GeneratedScript[],
  config: RunConfig,
  options: ExecuteOptions = {},
): Promise<ExecuteResult> {
  const paths = await writeRunContext(config);
  // Clear stale results so the report reflects only this run.
  await rm(paths.allureResults, { recursive: true, force: true });
  await rm(paths.pwJson, { force: true });
  const specPaths = scripts.map((s) => s.specPath);
  const cases = scripts.map((s) => s.case);
  const exitCode = await runPlaywright(specPaths, config, paths, options);
  options.onProgress?.(`Playwright 退出码: ${exitCode}`);
  const caseResults = await parseReport(paths.pwJson, cases);
  return { cases: caseResults, playwrightExitCode: exitCode };
}

function runPlaywright(
  specPaths: string[],
  config: RunConfig,
  paths: RunContextPaths,
  options: ExecuteOptions,
): Promise<number> {
  return new Promise<number>((resolvePromise) => {
    const bin = process.platform === "win32" ? "playwright.cmd" : "playwright";
    const playwright = resolve(paths.workDir, "node_modules", ".bin", bin);
    const env = {
      ...process.env,
      WTEA_RUN_CONTEXT: paths.runContextPath,
      WTEA_BASE_URL: config.baseUrl,
      WTEA_ALLURE_RESULTS: paths.allureResults,
      WTEA_PW_JSON: paths.pwJson,
      WTEA_TEST_DIR: generatedDir(paths.workDir),
      WTEA_HEADLESS: config.headless === false ? "false" : "true",
    };
    const child = spawn(playwright, ["test", ...specPaths], {
      cwd: paths.workDir,
      env,
      shell: process.platform === "win32",
    });
    child.stdout?.on("data", (c: Buffer) => options.onProgress?.(c.toString().trimEnd()));
    child.stderr?.on("data", (c: Buffer) => options.onProgress?.(c.toString().trimEnd()));
    child.on("error", () => resolvePromise(1));
    child.on("close", (code: number | null) => resolvePromise(code ?? 1));
  });
}

export function summarize(cases: CaseResult[]): RunSummary {
  return {
    total: cases.length,
    passed: cases.filter((c) => c.status === "passed").length,
    failed: cases.filter((c) => c.status === "failed").length,
    skipped: cases.filter((c) => c.status === "skipped").length,
  };
}
