import type { Priority } from "../types.js";

const EMPTY_MARKERS = new Set(["", "无", "无。", "none", "n/a", "na", "-", "—", "/"]);

/** Strip a leading list marker like `1.` `1、` `1)` `(1)` `①` `步骤1:` `-` `*`. */
function stripNumbering(line: string): string {
  return line
    .replace(/^\s*[（(]?\d+[)）]?\s*[.、:：)]?\s*/, "")
    .replace(/^\s*步骤\s*\d+\s*[:：.、]?\s*/, "")
    .replace(/^\s*[-*•·]\s*/, "")
    .replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/, "")
    .trim();
}

/**
 * Split a multi-line / numbered cell into an ordered list of clean descriptions.
 * Handles newline-separated lines and single-line "1.xxx 2.yyy" sequences.
 */
export function splitSteps(cell: string | undefined): string[] {
  if (!cell) return [];
  const text = String(cell).replace(/\r\n?/g, "\n").trim();
  if (!text) return [];
  let lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  // Single line containing several numbered steps, e.g. "1.打开 2.输入 3.点击".
  if (lines.length === 1) {
    const inline = lines[0]
      .split(/(?=(?:^|\s)\d+\s*[.、)]\s*)/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (inline.length > 1) lines = inline;
  }
  return lines.map(stripNumbering).filter((l) => l.length > 0);
}

/** "无"/空/占位符 → []; otherwise split into a list like steps. */
export function normalizePreconditions(cell: string | undefined): string[] {
  if (!cell) return [];
  const text = String(cell).trim();
  if (EMPTY_MARKERS.has(text.toLowerCase())) return [];
  return splitSteps(text);
}

/** Normalize a variety of priority spellings into the canonical Priority. */
export function normalizePriority(cell: string | undefined): Priority {
  if (!cell) return "unknown";
  const v = String(cell).trim().toLowerCase();
  if (["p0", "0", "最高", "紧急", "critical", "blocker"].includes(v)) return "P0";
  if (["p1", "1", "高", "high"].includes(v)) return "P1";
  if (["p2", "2", "中", "medium", "normal", "中等"].includes(v)) return "P2";
  if (["p3", "3", "低", "low", "minor"].includes(v)) return "P3";
  if (v.startsWith("p0")) return "P0";
  if (v.startsWith("p1")) return "P1";
  if (v.startsWith("p2")) return "P2";
  if (v.startsWith("p3")) return "P3";
  return "unknown";
}

/** Split expected results into individual judgement points. */
export function splitExpectations(cell: string | undefined): string[] {
  return splitSteps(cell);
}
