import type { CanonicalCase, EnvironmentInfo, RunConfig, RunResult } from "./types.js";

export interface ParseInput {
  excelPath?: string;
  naturalLanguage?: string;
}

export interface GeneratedScript {
  case: CanonicalCase;
  /** Absolute path to the generated .spec.ts file. */
  specPath: string;
}

export interface GenerateResult {
  scripts: GeneratedScript[];
  /** Cases that could not be turned into runnable scripts, with reasons. */
  skipped: { case: CanonicalCase; reason: string }[];
}

/**
 * Core Engine contract (design D1). Each capability is an independently usable
 * unit so future shells (MCP / HTTP) can reuse the same engine without copying
 * orchestration logic out of the CLI.
 */
export interface CoreEngine {
  parseCases(input: ParseInput): Promise<CanonicalCase[]>;
  checkReadiness(config: RunConfig): Promise<EnvironmentInfo>;
  generateScripts(cases: CanonicalCase[], config: RunConfig): Promise<GenerateResult>;
  runTests(scripts: GeneratedScript[], config: RunConfig): Promise<RunResult>;
  buildReport(result: RunResult, config: RunConfig): Promise<RunResult>;
}
