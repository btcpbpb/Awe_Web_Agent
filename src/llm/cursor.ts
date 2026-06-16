import { spawn } from "node:child_process";
import type { LlmConfig } from "../core/types.js";
import { LlmError, type LlmCompletionOptions, type LlmProvider } from "./provider.js";

/**
 * Cursor built-in model adapter via the Cursor CLI (`cursor-agent`) in headless
 * print mode. This keeps the default provider aligned with the Cursor
 * environment without requiring an external API key.
 *
 * The exact binary/flags can be overridden via `llm.command`.
 */
export class CursorProvider implements LlmProvider {
  readonly name = "cursor";
  private readonly command: string;
  private readonly model?: string;

  constructor(config: LlmConfig) {
    this.command = config.command ?? "cursor-agent";
    this.model = config.model;
  }

  async complete(prompt: string, options: LlmCompletionOptions = {}): Promise<string> {
    const fullPrompt = options.system ? `${options.system}\n\n${prompt}` : prompt;
    const args = ["-p", "--output-format", "text"];
    if (this.model) args.push("--model", this.model);
    return await this.run(args, fullPrompt);
  }

  private run(args: string[], input: string): Promise<string> {
    return new Promise<string>((resolvePromise, reject) => {
      let child;
      try {
        child = spawn(this.command, args, {
          stdio: ["pipe", "pipe", "pipe"],
          shell: process.platform === "win32",
        });
      } catch (err) {
        reject(new LlmError(`无法启动 Cursor CLI (${this.command}): ${(err as Error).message}`));
        return;
      }
      let stdout = "";
      let stderr = "";
      child.on("error", (err: Error) => {
        reject(
          new LlmError(
            `无法调用 Cursor CLI (${this.command})。请确认已安装 cursor-agent，或改用外部 API provider。原因: ${err.message}`,
          ),
        );
      });
      child.stdout?.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
      child.stderr?.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
      child.on("close", (code: number | null) => {
        if (code === 0) {
          resolvePromise(stdout.trim());
        } else {
          reject(
            new LlmError(
              `Cursor CLI 退出码 ${code}: ${stderr.trim() || stdout.trim() || "(无输出)"}`,
            ),
          );
        }
      });
      child.stdin?.write(input);
      child.stdin?.end();
    });
  }
}
