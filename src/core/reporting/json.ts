import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { collectSecrets, redactValue } from "../redact.js";
import type { RunConfig, RunResult } from "../types.js";

export interface JsonResult {
  summary: RunResult["summary"];
  environmentOk: boolean;
  environment: RunResult["environment"];
  failures: {
    id: string;
    module: string;
    title: string;
    priority: string;
    source: unknown;
    category: string;
    message: string;
    failedStep?: string;
    evidence?: unknown;
  }[];
  cases: {
    id: string;
    module: string;
    title: string;
    priority: string;
    status: string;
    source: unknown;
  }[];
  reportPath?: string;
}

/** Build the machine-readable result object, with all secrets redacted. */
export function buildJsonResult(result: RunResult, config: RunConfig): JsonResult {
  const secrets = collectSecrets(config);
  const json: JsonResult = {
    summary: result.summary,
    environmentOk: result.environmentOk,
    environment: result.environment,
    failures: result.failures.map((c) => ({
      id: c.id,
      module: c.module,
      title: c.title,
      priority: c.priority,
      source: c.source,
      category: c.failure?.category ?? "unknown",
      message: c.failure?.message ?? "",
      failedStep: c.failure?.failedStep,
      evidence: c.failure?.evidence,
    })),
    cases: result.cases.map((c) => ({
      id: c.id,
      module: c.module,
      title: c.title,
      priority: c.priority,
      status: c.status,
      source: c.source,
    })),
    reportPath: result.reportPath,
  };
  return redactValue(json, secrets);
}

/** Write the JSON result file and return its absolute path. */
export async function writeJsonResult(
  result: RunResult,
  config: RunConfig,
  fileName = "wtea-result.json",
): Promise<string> {
  const workDir = config.workDir ?? process.cwd();
  const path = resolve(workDir, fileName);
  const json = buildJsonResult(result, config);
  await writeFile(path, JSON.stringify(json, null, 2), "utf8");
  return path;
}
