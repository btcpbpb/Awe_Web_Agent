import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

/**
 * Shared helpers for generated specs. `login(page)` re-authenticates the admin
 * at the start of every case (per-case isolation), and `uniqueName(prefix)`
 * produces collision-free names for UI-created test data.
 */
export interface RunContext {
  baseUrl: string;
  loginUrl: string;
  admin: { username: string; password: string };
}

let cached: RunContext | undefined;

/** Load the runtime context (URLs + admin credentials) written by the engine. */
export function runContext(): RunContext {
  if (cached) return cached;
  const path = process.env.WTEA_RUN_CONTEXT;
  if (!path) {
    throw new Error("WTEA_RUN_CONTEXT 未设置：请通过 wtea CLI 运行生成的脚本。");
  }
  cached = JSON.parse(readFileSync(path, "utf8")) as RunContext;
  return cached;
}

/** Collision-free name for UI-created data so a case can be re-run safely. */
export function uniqueName(prefix = "wtea"): string {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${stamp}${rand}`;
}

/**
 * Heuristic admin login used as each case's initial state. Mirrors the readiness
 * probe: open the login page, fill the first username/password fields, submit,
 * and verify we left the form.
 */
export async function login(page: Page): Promise<void> {
  const ctx = runContext();
  const loginUrl = ctx.loginUrl || ctx.baseUrl;
  await page.goto(loginUrl, { waitUntil: "domcontentloaded", timeout: 30_000 });

  const password = page.locator('input[type="password"]').first();
  await password.waitFor({ state: "visible", timeout: 10_000 });

  const username = page
    .locator(
      'input[type="text"], input[type="email"], input[name*="user" i], input[name*="account" i], input:not([type])',
    )
    .first();
  if (await username.count()) {
    await username.fill(ctx.admin.username, { timeout: 10_000 });
  }
  await password.fill(ctx.admin.password, { timeout: 10_000 });

  const submit = page
    .getByRole("button", { name: /登录|登入|sign\s*in|log\s*in|提交/i })
    .or(page.locator('button[type="submit"], input[type="submit"]'))
    .first();
  if (await submit.count()) {
    await Promise.all([
      page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => undefined),
      submit.click({ timeout: 10_000 }),
    ]);
  } else {
    await password.press("Enter");
    await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => undefined);
  }
  await page.waitForTimeout(300);
}
