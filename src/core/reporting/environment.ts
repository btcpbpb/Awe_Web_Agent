import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { EnvironmentInfo } from "../types.js";

function escapeKey(name: string): string {
  return name.replace(/[\s=:]+/g, "_");
}

/** Write Allure's environment.properties with env + readiness conclusion. */
export async function writeEnvironmentProperties(
  allureResultsDir: string,
  env: EnvironmentInfo,
): Promise<void> {
  await mkdir(allureResultsDir, { recursive: true });
  const lines = [
    `被测URL=${env.baseUrl}`,
    `登录地址=${env.loginUrl ?? env.baseUrl}`,
    `检测时间=${env.checkedAt}`,
    `环境准入=${env.readinessOk ? "通过" : "不可用"}`,
  ];
  for (const c of env.checks) {
    lines.push(`检查_${escapeKey(c.name)}=${c.status}${c.message ? ` (${c.message})` : ""}`);
  }
  await writeFile(join(allureResultsDir, "environment.properties"), lines.join("\n") + "\n", "utf8");
}
