import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { caseSlug } from "../parsing/canonical.js";
import type { CanonicalCase, RunConfig } from "../types.js";
import { buildSpecSource, type PageObjectImport } from "./template.js";

export function generatedDir(workDir: string): string {
  return resolve(workDir, "generated");
}

export function specFilePath(workDir: string, c: CanonicalCase): string {
  return join(generatedDir(workDir), `${caseSlug(c)}.spec.ts`);
}

/** Write a single case's .spec.ts to the generated/ directory. */
export async function writeSpec(
  c: CanonicalCase,
  config: RunConfig,
  po?: PageObjectImport,
): Promise<string> {
  const workDir = config.workDir ?? process.cwd();
  const dir = generatedDir(workDir);
  await mkdir(dir, { recursive: true });
  const path = specFilePath(workDir, c);
  await writeFile(path, buildSpecSource(c, po), "utf8");
  return path;
}

export interface ValidationResult {
  ok: boolean;
  output: string;
}

/**
 * Compile-check generated specs (and the PO assets they import) with a lenient
 * tsconfig. Used as the post-generation gate (task 7.5).
 */
export function validateGenerated(workDir: string): Promise<ValidationResult> {
  return new Promise<ValidationResult>((resolvePromise) => {
    const tscBin = process.platform === "win32" ? "tsc.cmd" : "tsc";
    const tsc = resolve(workDir, "node_modules", ".bin", tscBin);
    const child = spawn(tsc, ["-p", "tsconfig.generated.json"], {
      cwd: workDir,
      shell: process.platform === "win32",
    });
    let output = "";
    child.stdout?.on("data", (c: Buffer) => (output += c.toString()));
    child.stderr?.on("data", (c: Buffer) => (output += c.toString()));
    child.on("error", (err: Error) => resolvePromise({ ok: false, output: String(err) }));
    child.on("close", (code: number | null) => resolvePromise({ ok: code === 0, output: output.trim() }));
  });
}
