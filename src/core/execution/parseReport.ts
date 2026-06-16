import { readFile } from "node:fs/promises";
import type {
  CanonicalCase,
  CaseFailure,
  CaseResult,
  FailureCategory,
  StepResult,
  StepStatus,
} from "../types.js";

interface PwAttachment {
  name: string;
  path?: string;
  contentType?: string;
}

interface PwStep {
  title: string;
  category?: string;
  error?: unknown;
}

interface PwTestResult {
  status?: string;
  steps?: PwStep[];
  error?: { message?: string };
  errors?: { message?: string }[];
  attachments?: PwAttachment[];
}

interface PwTest {
  status?: string;
  results?: PwTestResult[];
}

interface PwSpec {
  title: string;
  tests?: PwTest[];
}

interface PwSuite {
  specs?: PwSpec[];
  suites?: PwSuite[];
}

interface PwReport {
  suites?: PwSuite[];
}

function collectSpecs(suites: PwSuite[] | undefined, out: PwSpec[]): void {
  for (const s of suites ?? []) {
    for (const spec of s.specs ?? []) out.push(spec);
    collectSpecs(s.suites, out);
  }
}

function normalizeStatus(status: string | undefined): StepStatus {
  if (status === "passed") return "passed";
  if (status === "skipped" || status === "interrupted") return "skipped";
  return "failed";
}

function categorize(message: string, failedStep?: string): FailureCategory {
  const m = message.toLowerCase();
  if ((failedStep && /(造数|create|新建|新增)/i.test(failedStep)) || /create/.test(m)) {
    if (/locator|element|getby|waiting for|not found|未找到/.test(m)) return "data_creation_failed";
  }
  if (/expect|assert|tohave|tobevisible|tocontain|断言/.test(m)) return "assertion_failed";
  if (/locator|waiting for selector|getby|element is not|not found|未找到|resolved to 0/.test(m)) {
    return "element_not_found";
  }
  return "unknown";
}

function parseTitle(title: string): { id: string; module: string; title: string } {
  const parts = title.split("|").map((p) => p.trim());
  if (parts.length >= 3) return { id: parts[0], module: parts[1], title: parts.slice(2).join(" | ") };
  return { id: title, module: "未分组", title };
}

/**
 * Parse the Playwright JSON report into CaseResults: per-step statuses, overall
 * status, failure category and evidence (screenshot/trace/video) paths.
 */
export async function parseReport(
  jsonPath: string,
  cases: CanonicalCase[],
): Promise<CaseResult[]> {
  let report: PwReport;
  try {
    report = JSON.parse(await readFile(jsonPath, "utf8")) as PwReport;
  } catch {
    return [];
  }
  const caseById = new Map(cases.map((c) => [c.id, c]));
  const specs: PwSpec[] = [];
  collectSpecs(report.suites, specs);
  const results: CaseResult[] = [];
  for (const spec of specs) {
    const meta = parseTitle(spec.title);
    const known = caseById.get(meta.id);
    const result = spec.tests?.[0]?.results?.at(-1);
    const status = normalizeStatus(result?.status ?? spec.tests?.[0]?.status);
    const topSteps = (result?.steps ?? []).filter((s) => s.category === "test.step");
    const steps: StepResult[] = topSteps.map((s) => ({
      description: s.title,
      status: s.error ? "failed" : "passed",
    }));
    let failure: CaseFailure | undefined;
    if (status === "failed") {
      const failedStep = topSteps.find((s) => s.error)?.title;
      const message =
        result?.error?.message ??
        result?.errors?.[0]?.message ??
        "用例执行失败（无错误详情）";
      const attachments = result?.attachments ?? [];
      failure = {
        category: categorize(message, failedStep),
        message: message.split("\n").slice(0, 6).join("\n"),
        failedStep,
        evidence: {
          screenshot: attachments.find((a) => a.name === "screenshot")?.path,
          trace: attachments.find((a) => a.name === "trace")?.path,
          video: attachments.find((a) => a.name === "video")?.path,
        },
      };
    }
    results.push({
      id: meta.id,
      module: known?.module ?? meta.module,
      title: known?.title ?? meta.title,
      priority: known?.priority ?? "unknown",
      status,
      source: known?.source ?? { type: "natural_language" },
      steps,
      failure,
    });
  }
  return results;
}
