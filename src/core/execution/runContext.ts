import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { effectiveLoginUrl } from "../config.js";
import type { RunConfig } from "../types.js";

export interface RunContextPaths {
  workDir: string;
  wteaDir: string;
  runContextPath: string;
  allureResults: string;
  pwJson: string;
}

export function runPaths(config: RunConfig): RunContextPaths {
  const workDir = config.workDir ?? process.cwd();
  const wteaDir = resolve(workDir, ".wtea");
  return {
    workDir,
    wteaDir,
    runContextPath: resolve(wteaDir, "run-context.json"),
    allureResults: resolve(workDir, "allure-results"),
    pwJson: resolve(wteaDir, "pw-results.json"),
  };
}

/**
 * Persist the runtime context (URLs + admin credentials) consumed by the
 * Playwright subprocess. Lives under the gitignored .wtea/ dir; credentials are
 * redacted in all reports/JSON output.
 */
export async function writeRunContext(config: RunConfig): Promise<RunContextPaths> {
  const paths = runPaths(config);
  await mkdir(paths.wteaDir, { recursive: true });
  const context = {
    baseUrl: config.baseUrl,
    loginUrl: effectiveLoginUrl(config),
    admin: { username: config.admin.username, password: config.admin.password },
  };
  await writeFile(paths.runContextPath, JSON.stringify(context, null, 2), "utf8");
  return paths;
}
