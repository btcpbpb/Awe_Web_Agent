import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Failure buckets aligned with execution/parseReport.ts categorize().
const CATEGORIES = [
  {
    name: "环境不可用",
    messageRegex: ".*(环境不可用|登录探活|登录页不可访问|readiness).*",
    matchedStatuses: ["failed", "broken"],
  },
  {
    name: "造数失败",
    messageRegex: ".*(造数|create|新建|新增).*(locator|element|未找到|not found).*",
    matchedStatuses: ["failed", "broken"],
  },
  {
    name: "元素未找到",
    messageRegex: ".*(locator|getBy|waiting for|未找到|resolved to 0|element is not).*",
    matchedStatuses: ["failed", "broken"],
  },
  {
    name: "断言失败",
    messageRegex: ".*(expect|assert|toHave|toBeVisible|toContain|断言).*",
    matchedStatuses: ["failed"],
  },
];

/** Write Allure categories.json for failure classification in the HTML report. */
export async function writeCategories(allureResultsDir: string): Promise<void> {
  await mkdir(allureResultsDir, { recursive: true });
  await writeFile(
    join(allureResultsDir, "categories.json"),
    JSON.stringify(CATEGORIES, null, 2),
    "utf8",
  );
}
