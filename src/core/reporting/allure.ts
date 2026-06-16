import { spawn } from "node:child_process";
import { resolve } from "node:path";

export interface AllureGenResult {
  generated: boolean;
  reportDir: string;
  reason?: string;
}

function run(command: string, args: string[], cwd: string): Promise<{ code: number; out: string }> {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, { cwd, shell: process.platform === "win32" });
    let out = "";
    child.stdout?.on("data", (c: Buffer) => (out += c.toString()));
    child.stderr?.on("data", (c: Buffer) => (out += c.toString()));
    child.on("error", () => resolvePromise({ code: -1, out: `${out}\n(无法启动 ${command})` }));
    child.on("close", (code: number | null) => resolvePromise({ code: code ?? -1, out }));
  });
}

/**
 * Generate the Allure HTML report from allure-results. Requires the Allure CLI
 * (which needs a JRE). When unavailable, degrades gracefully: allure-results and
 * the structured JSON are still produced, and the caller is told how to install.
 */
export async function generateHtml(
  allureResultsDir: string,
  reportDir: string,
  workDir: string,
): Promise<AllureGenResult> {
  const command = process.platform === "win32" ? "allure.cmd" : "allure";
  const probe = await run(command, ["--version"], workDir);
  if (probe.code !== 0) {
    return {
      generated: false,
      reportDir,
      reason:
        "未检测到 Allure CLI(需要 JRE)。已产出 allure-results 与 JSON 结果。安装后可运行: " +
        `allure generate "${allureResultsDir}" -o "${reportDir}" --clean`,
    };
  }
  const gen = await run(
    command,
    ["generate", resolve(allureResultsDir), "-o", resolve(reportDir), "--clean"],
    workDir,
  );
  if (gen.code !== 0) {
    return { generated: false, reportDir, reason: `allure generate 失败: ${gen.out.slice(0, 300)}` };
  }
  return { generated: true, reportDir };
}
