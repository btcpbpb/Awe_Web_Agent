#!/usr/bin/env node
import { Command } from "commander";
import { loadConfig, type ConfigOverrides } from "../core/config.js";
import { runPipeline } from "../core/pipeline.js";
import { DefaultEngine } from "../core/defaultEngine.js";
import { createProvider } from "../llm/factory.js";
import { presentCases } from "../core/parsing/present.js";
import type { LlmConfig, LlmProviderType, RunResult } from "../core/types.js";

const program = new Command();
program
  .name("wtea")
  .description("Web 测试执行 Agent：用例 → 脚本 → 执行 → 报告")
  .version("0.1.0");

function commonLlmOptions(cmd: Command): Command {
  return cmd
    .option("--provider <provider>", "LLM provider: cursor|openai|anthropic|local")
    .option("--model <model>", "LLM 模型名")
    .option("--api-key <key>", "外部 LLM API Key")
    .option("--llm-base-url <url>", "外部 LLM 端点 baseUrl");
}

commonLlmOptions(
  program
    .command("run")
    .description("解析用例 → 准入 → 生成 → 执行 → 报告")
    .option("-c, --config <path>", "配置文件路径 (JSON)")
    .option("--excel <path>", "Excel 用例文件 (.xlsx)")
    .option("--nl <text>", "单条自然语言用例")
    .option("--base-url <url>", "被测站点根地址")
    .option("--login-url <url>", "登录地址")
    .option("--admin-user <user>", "管理员账号")
    .option("--admin-pass <pass>", "管理员密码")
    .option("--work-dir <dir>", "工作目录 (产物输出根)")
    .option("--headed", "以有头模式运行浏览器", false),
).action(async (opts) => {
  if (!opts.excel && !opts.nl) {
    console.error("错误: 需要 --excel <path> 或 --nl <text> 之一");
    process.exitCode = 1;
    return;
  }
  const overrides: ConfigOverrides = {
    baseUrl: opts.baseUrl,
    loginUrl: opts.loginUrl,
    adminUsername: opts.adminUser,
    adminPassword: opts.adminPass,
    provider: opts.provider as LlmProviderType | undefined,
    model: opts.model,
    apiKey: opts.apiKey,
    llmBaseUrl: opts.llmBaseUrl,
    headless: opts.headed ? false : undefined,
    workDir: opts.workDir,
  };
  try {
    const config = await loadConfig(opts.config, overrides);
    const { result, aborted } = await runPipeline(
      { excelPath: opts.excel, naturalLanguage: opts.nl },
      config,
      { onProgress: (m) => console.log(m) },
    );
    if (result) printSummary(result);
    if (aborted) {
      console.error("\n环境准入失败：已产出「环境不可用」报告。");
      process.exitCode = 2;
    }
  } catch (err) {
    console.error(`\n执行失败: ${(err as Error).message}`);
    process.exitCode = 1;
  }
});

commonLlmOptions(
  program
    .command("parse")
    .description("仅解析用例并查看 Canonical Case（不执行）")
    .option("--excel <path>", "Excel 用例文件 (.xlsx)")
    .option("--nl <text>", "单条自然语言用例")
    .option("--base-url <url>", "默认测试URL（自然语言用例可用）"),
).action(async (opts) => {
  if (!opts.excel && !opts.nl) {
    console.error("错误: 需要 --excel <path> 或 --nl <text> 之一");
    process.exitCode = 1;
    return;
  }
  const llm: LlmConfig = {
    provider: (opts.provider ?? "cursor") as LlmProviderType,
    model: opts.model,
    apiKey: opts.apiKey,
    baseUrl: opts.llmBaseUrl,
  };
  try {
    const provider = createProvider(llm);
    const engine = new DefaultEngine(provider, { onProgress: (m) => console.log(m) });
    const cases = await engine.parseCases({ excelPath: opts.excel, naturalLanguage: opts.nl });
    console.log("\n" + presentCases(cases));
  } catch (err) {
    console.error(`\n解析失败: ${(err as Error).message}`);
    process.exitCode = 1;
  }
});

function printSummary(result: RunResult): void {
  const s = result.summary;
  console.log("\n==================== 执行汇总 ====================");
  console.log(`环境准入: ${result.environmentOk ? "通过" : "不可用"}`);
  console.log(`用例: 总 ${s.total} | 通过 ${s.passed} | 失败 ${s.failed} | 跳过 ${s.skipped}`);
  if (result.failures.length) {
    console.log("失败用例:");
    for (const f of result.failures) {
      console.log(`  - [${f.failure?.category ?? "unknown"}] ${f.id} ${f.title}`);
    }
  }
  if (result.reportPath) console.log(`HTML 报告: ${result.reportPath}`);
  if (result.jsonPath) console.log(`JSON 结果: ${result.jsonPath}`);
  console.log("=================================================");
}

program.parseAsync(process.argv);
