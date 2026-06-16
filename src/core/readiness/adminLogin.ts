import { chromium } from "@playwright/test";
import { attemptAdminLogin } from "../browser/login.js";
import type { Check } from "./check.js";

/** Required hard gate: the admin account must be able to log in. */
export const adminLoginCheck: Check = {
  name: "管理员登录探活",
  required: true,
  async run(ctx) {
    const browser = await chromium.launch({ headless: ctx.config.headless ?? true });
    try {
      const context = await browser.newContext();
      const page = await context.newPage();
      const result = await attemptAdminLogin(page, ctx.config);
      await context.close();
      return { status: result.success ? "pass" : "fail", message: result.message };
    } catch (err) {
      return { status: "fail", message: `登录探活执行异常: ${(err as Error).message}` };
    } finally {
      await browser.close();
    }
  },
};
