import { effectiveLoginUrl } from "../config.js";
import type { EnvironmentInfo, ReadinessCheckResult, RunConfig } from "../types.js";
import { adminLoginCheck } from "./adminLogin.js";
import type { Check, ReadinessContext } from "./check.js";

/** Default ordered check list. New dimensions can be appended without arch changes. */
export const DEFAULT_CHECKS: Check[] = [adminLoginCheck];

export interface ReadinessOptions {
  checks?: Check[];
  onProgress?: (msg: string) => void;
}

/**
 * Run the readiness check list. Environment is deemed unavailable when any
 * required check fails; optional checks are recorded but never block.
 */
export async function checkReadiness(
  config: RunConfig,
  options: ReadinessOptions = {},
): Promise<EnvironmentInfo> {
  const checks = options.checks ?? DEFAULT_CHECKS;
  const ctx: ReadinessContext = { config };
  const results: ReadinessCheckResult[] = [];
  let readinessOk = true;
  for (const check of checks) {
    options.onProgress?.(`准入检查: ${check.name} ...`);
    const start = Date.now();
    let result: ReadinessCheckResult;
    try {
      const outcome = await check.run(ctx);
      result = {
        name: check.name,
        required: check.required,
        status: outcome.status,
        message: outcome.message,
        durationMs: Date.now() - start,
      };
    } catch (err) {
      result = {
        name: check.name,
        required: check.required,
        status: "fail",
        message: `检查异常: ${(err as Error).message}`,
        durationMs: Date.now() - start,
      };
    }
    results.push(result);
    options.onProgress?.(`  → ${result.status}${result.message ? `: ${result.message}` : ""}`);
    if (check.required && result.status === "fail") {
      readinessOk = false;
      // Required gate failed → stop running further checks.
      break;
    }
  }
  return {
    baseUrl: config.baseUrl,
    loginUrl: effectiveLoginUrl(config),
    checkedAt: new Date().toISOString(),
    readinessOk,
    checks: results,
  };
}
