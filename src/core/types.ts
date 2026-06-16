// Shared domain types for the Web Test Execution Agent.
// The Canonical Case is the single intermediate model (design D2): every input
// source is normalized into it, and all downstream stages depend only on it.

export type CaseSourceType = "excel" | "natural_language";

export interface CaseSource {
  type: CaseSourceType;
  /** Excel workbook filename (when type === "excel"). */
  file?: string;
  /** 1-based sheet row number including header offset (when type === "excel"). */
  row?: number;
  /** Original natural-language text (when type === "natural_language"). */
  raw?: string;
}

export type Priority = "P0" | "P1" | "P2" | "P3" | "unknown";

/** Semantic intent of a step, optionally enriched by the LLM (design D3). */
export interface StepAction {
  kind: "navigate" | "login" | "input" | "click" | "select" | "create" | "wait" | "custom";
  /** Human description of the target page/element (not a raw locator). */
  target?: string;
  value?: string;
  note?: string;
}

export interface CaseStep {
  index: number;
  /** Human-readable description, used verbatim as the Allure test.step title. */
  description: string;
  action?: StepAction;
}

/** Semantic intent of an expectation, optionally enriched by the LLM. */
export interface AssertionIntent {
  kind: "containsText" | "urlContains" | "visible" | "custom";
  value?: string;
  note?: string;
}

export interface CaseExpectation {
  index: number;
  description: string;
  assertion?: AssertionIntent;
}

export interface CanonicalCase {
  id: string;
  module: string;
  title: string;
  priority: Priority;
  /** 测试URL — the page/route the case targets. */
  baseUrl: string;
  preconditions: string[];
  steps: CaseStep[];
  expected: CaseExpectation[];
  source: CaseSource;
  /** false when validation failed; such cases are reported but not executed. */
  executable: boolean;
  validationErrors?: string[];
}

export type LlmProviderType = "cursor" | "openai" | "anthropic" | "local";

export interface LlmConfig {
  provider: LlmProviderType;
  model?: string;
  /** API key for external providers (openai/anthropic/local). */
  apiKey?: string;
  /** Endpoint base URL for openai/local OpenAI-compatible providers. */
  baseUrl?: string;
  /** Override the cursor-agent binary/command for the cursor provider. */
  command?: string;
}

export interface AdminCredentials {
  username: string;
  password: string;
}

export interface RunConfig {
  /** Root URL of the system under test. */
  baseUrl: string;
  /** Login page URL; defaults to baseUrl when omitted. */
  loginUrl?: string;
  admin: AdminCredentials;
  llm: LlmConfig;
  headless?: boolean;
  /** Base directory for generated artifacts; defaults to the project root. */
  workDir?: string;
}

export type CheckStatus = "pass" | "fail" | "skip";

export interface ReadinessCheckResult {
  name: string;
  required: boolean;
  status: CheckStatus;
  message?: string;
  durationMs?: number;
}

export interface EnvironmentInfo {
  baseUrl: string;
  loginUrl?: string;
  checkedAt: string;
  readinessOk: boolean;
  checks: ReadinessCheckResult[];
}

export type StepStatus = "passed" | "failed" | "skipped";

export interface StepResult {
  description: string;
  status: StepStatus;
}

export type FailureCategory =
  | "environment_unavailable"
  | "element_not_found"
  | "assertion_failed"
  | "data_creation_failed"
  | "unknown";

export interface FailureEvidence {
  screenshot?: string;
  trace?: string;
  video?: string;
}

export interface CaseFailure {
  category: FailureCategory;
  message: string;
  failedStep?: string;
  evidence?: FailureEvidence;
}

export interface CaseResult {
  id: string;
  module: string;
  title: string;
  priority: Priority;
  status: StepStatus;
  source: CaseSource;
  steps: StepResult[];
  failure?: CaseFailure;
}

export interface RunSummary {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
}

export interface RunResult {
  summary: RunSummary;
  environmentOk: boolean;
  environment: EnvironmentInfo;
  /** Subset of `cases` whose status is failed, for quick machine consumption. */
  failures: CaseResult[];
  cases: CaseResult[];
  /** Path to the generated Allure HTML report (when produced). */
  reportPath?: string;
  /** Path to the structured JSON result file. */
  jsonPath?: string;
}
