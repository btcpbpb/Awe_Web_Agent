import type { Page } from "@playwright/test";
import { effectiveLoginUrl } from "../config.js";
import type { RunConfig } from "../types.js";

export interface LoginResult {
  success: boolean;
  message: string;
}

/**
 * Heuristic admin login: open the login page, fill the first visible username
 * and password fields, submit, and verify we left the login form. Used both by
 * the readiness probe and as the default `login(admin)` behaviour. Generated
 * Page Objects may override this with page-specific locators.
 */
export async function attemptAdminLogin(page: Page, config: RunConfig): Promise<LoginResult> {
  const loginUrl = effectiveLoginUrl(config);
  try {
    await page.goto(loginUrl, { waitUntil: "domcontentloaded", timeout: 30_000 });
  } catch (err) {
    return { success: false, message: `登录页不可访问 (${loginUrl}): ${(err as Error).message}` };
  }
  const password = page.locator('input[type="password"]').first();
  try {
    await password.waitFor({ state: "visible", timeout: 10_000 });
  } catch {
    return { success: false, message: "未在登录页找到密码输入框，无法完成登录探活" };
  }
  const username = page
    .locator(
      'input[type="text"], input[type="email"], input[name*="user" i], input[name*="account" i], input:not([type])',
    )
    .first();
  try {
    if (await username.count()) {
      await username.fill(config.admin.username, { timeout: 10_000 });
    }
    await password.fill(config.admin.password, { timeout: 10_000 });
  } catch (err) {
    return { success: false, message: `填写登录表单失败: ${(err as Error).message}` };
  }
  const submit = page
    .getByRole("button", { name: /登录|登入|sign\s*in|log\s*in|提交/i })
    .or(page.locator('button[type="submit"], input[type="submit"]'))
    .first();
  try {
    if (await submit.count()) {
      await Promise.all([
        page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => undefined),
        submit.click({ timeout: 10_000 }),
      ]);
    } else {
      await password.press("Enter");
      await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => undefined);
    }
  } catch (err) {
    return { success: false, message: `提交登录失败: ${(err as Error).message}` };
  }
  // Success heuristic: the password field is gone, or we navigated away.
  await page.waitForTimeout(500);
  const stillOnPasswordForm = await page
    .locator('input[type="password"]')
    .first()
    .isVisible()
    .catch(() => false);
  const currentUrl = page.url();
  const movedAway = !urlsEqual(currentUrl, loginUrl);
  if (!stillOnPasswordForm || movedAway) {
    return { success: true, message: `管理员登录成功（当前页面: ${currentUrl}）` };
  }
  return {
    success: false,
    message: "提交后仍停留在登录表单，登录可能失败（凭据无效或登录流程不同）",
  };
}

function urlsEqual(a: string, b: string): boolean {
  const norm = (u: string): string => u.replace(/[#?].*$/, "").replace(/\/+$/, "");
  return norm(a) === norm(b);
}
