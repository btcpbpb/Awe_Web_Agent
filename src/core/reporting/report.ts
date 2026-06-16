import { resolve } from "node:path";
import { runPaths } from "../execution/runContext.js";
import type { RunConfig, RunResult } from "../types.js";
import { generateHtml } from "./allure.js";
import { writeCategories } from "./categories.js";
import { writeEnvironmentProperties } from "./environment.js";
import { writeJsonResult } from "./json.js";

export interface BuildReportOptions {
  onProgress?: (msg: string) => void;
}

/**
 * Assemble all report artifacts: environment.properties + categories.json into
 * allure-results, the Allure HTML report, and the structured JSON result.
 * Returns the RunResult enriched with report/json paths.
 */
export async function buildReport(
  result: RunResult,
  config: RunConfig,
  options: BuildReportOptions = {},
): Promise<RunResult> {
  const paths = runPaths(config);
  const reportDir = resolve(paths.workDir, "allure-report");
  await writeEnvironmentProperties(paths.allureResults, result.environment);
  await writeCategories(paths.allureResults);
  options.onProgress?.("生成 Allure HTML 报告 ...");
  const html = await generateHtml(paths.allureResults, reportDir, paths.workDir);
  if (html.generated) {
    options.onProgress?.(`HTML 报告: ${resolve(reportDir, "index.html")}`);
  } else {
    options.onProgress?.(`未生成 HTML 报告: ${html.reason}`);
  }
  const enriched: RunResult = {
    ...result,
    reportPath: html.generated ? resolve(reportDir, "index.html") : undefined,
  };
  const jsonPath = await writeJsonResult(enriched, config);
  enriched.jsonPath = jsonPath;
  options.onProgress?.(`JSON 结果: ${jsonPath}`);
  return enriched;
}
