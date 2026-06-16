import XLSX from "xlsx";
import type { WorkBook } from "xlsx";
import type { CanonicalCase } from "../types.js";
import { toExpectations, toSteps } from "./canonical.js";
import {
  normalizePreconditions,
  normalizePriority,
  splitExpectations,
  splitSteps,
} from "./normalize.js";

export class ExcelParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExcelParseError";
  }
}

type Field = "id" | "module" | "title" | "preconditions" | "steps" | "expected" | "priority" | "baseUrl";

// Header synonyms → canonical field. Matching is case-insensitive and trimmed.
const HEADER_SYNONYMS: Record<Field, string[]> = {
  id: ["用例id", "用例编号", "编号", "id", "case id", "caseid"],
  module: ["模块", "功能模块", "所属模块", "module"],
  title: ["标题", "用例标题", "用例名称", "名称", "title"],
  preconditions: ["前置条件", "前提条件", "preconditions", "precondition"],
  steps: ["测试步骤", "步骤", "操作步骤", "steps"],
  expected: ["预期结果", "预期", "期望结果", "expected", "expected result"],
  priority: ["优先级", "priority"],
  baseUrl: ["测试url", "测试地址", "url", "地址", "测试链接", "baseurl"],
};

const REQUIRED_HEADERS: Field[] = ["id", "title", "steps", "baseUrl"];

function normalizeHeader(h: unknown): string {
  return String(h ?? "").trim().toLowerCase().replace(/\s+/g, "");
}

function buildHeaderIndex(headerRow: unknown[]): Partial<Record<Field, number>> {
  const index: Partial<Record<Field, number>> = {};
  headerRow.forEach((cell, col) => {
    const norm = normalizeHeader(cell);
    if (!norm) return;
    for (const [field, synonyms] of Object.entries(HEADER_SYNONYMS) as [Field, string[]][]) {
      if (synonyms.some((s) => s.replace(/\s+/g, "") === norm)) {
        if (index[field] === undefined) index[field] = col;
      }
    }
  });
  return index;
}

/**
 * Parse an .xlsx file with the fixed 8-column template into Canonical Cases.
 * Header columns are matched by synonyms; rows missing required fields are
 * marked non-executable but do not abort parsing of valid rows.
 */
export function parseExcel(filePath: string): CanonicalCase[] {
  let workbook: WorkBook;
  try {
    workbook = XLSX.readFile(filePath);
  } catch (err) {
    throw new ExcelParseError(`无法读取 Excel 文件 ${filePath}: ${(err as Error).message}`);
  }
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new ExcelParseError("Excel 文件不含任何工作表");
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false });
  if (rows.length === 0) throw new ExcelParseError("Excel 工作表为空");

  const headerRow = rows[0];
  const headerIndex = buildHeaderIndex(headerRow);
  const missingHeaders = REQUIRED_HEADERS.filter((h) => headerIndex[h] === undefined);
  if (missingHeaders.length > 0) {
    const labels = missingHeaders.map((h) => HEADER_SYNONYMS[h][0]);
    throw new ExcelParseError(
      `Excel 缺少模板要求的列: ${labels.join("、")}（请使用 8 列模板：用例ID、模块、标题、前置条件、测试步骤、预期结果、优先级、测试URL）`,
    );
  }

  const fileName = filePath.split(/[\\/]/).pop() ?? filePath;
  const cases: CanonicalCase[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((c) => c === undefined || String(c).trim() === "")) continue;
    const get = (field: Field): string => {
      const col = headerIndex[field];
      if (col === undefined) return "";
      return String(row[col] ?? "").trim();
    };
    const rowNumber = r + 1; // 1-based incl. header
    const validationErrors: string[] = [];
    const id = get("id");
    const title = get("title");
    const stepsRaw = get("steps");
    const baseUrl = get("baseUrl");
    if (!id) validationErrors.push("缺少 用例ID");
    if (!stepsRaw) validationErrors.push("缺少 测试步骤");
    if (!baseUrl) validationErrors.push("缺少 测试URL");
    const steps = splitSteps(stepsRaw);
    const expected = splitExpectations(get("expected"));
    cases.push({
      id: id || `EXCEL-ROW-${rowNumber}`,
      module: get("module") || "未分组",
      title: title || `用例 ${rowNumber}`,
      priority: normalizePriority(get("priority")),
      baseUrl,
      preconditions: normalizePreconditions(get("preconditions")),
      steps: toSteps(steps),
      expected: toExpectations(expected),
      source: { type: "excel", file: fileName, row: rowNumber },
      executable: validationErrors.length === 0,
      validationErrors: validationErrors.length > 0 ? validationErrors : undefined,
    });
  }
  if (cases.length === 0) throw new ExcelParseError("Excel 中未找到任何用例数据行");
  return cases;
}
