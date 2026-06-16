import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Shared Page Object base. Generated Page Objects `extends BasePage` and reuse
 * these resilient wrappers (safe click, clear-then-fill, wait, unified
 * assertions). Generated specs only call these methods — never raw locators.
 */
export class BasePage {
  constructor(protected readonly page: Page) {}

  /** Navigate to a path (relative to WTEA_BASE_URL) or an absolute URL. */
  async goto(path = "/"): Promise<void> {
    const base = process.env.WTEA_BASE_URL ?? "";
    const url = /^https?:\/\//i.test(path)
      ? path
      : new URL(path || "/", base || "http://localhost").toString();
    await this.page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await this.waitForLoad();
  }

  /** Best-effort wait for the page to settle. */
  async waitForLoad(): Promise<void> {
    await this.page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => undefined);
  }

  /** Wait for visibility before clicking to avoid flaky races. */
  async safeClick(target: Locator | string): Promise<void> {
    const locator = typeof target === "string" ? this.page.getByText(target).first() : target;
    await locator.waitFor({ state: "visible", timeout: 10_000 });
    await locator.click({ timeout: 10_000 });
  }

  /** Clear an input then type a value. */
  async fillInput(locator: Locator, value: string): Promise<void> {
    await locator.waitFor({ state: "visible", timeout: 10_000 });
    await locator.fill("");
    await locator.fill(value);
  }

  /** Fill a field located by label / placeholder / name, with a textbox fallback. */
  async fillByLabel(label: string, value: string): Promise<void> {
    const candidates = [
      this.page.getByLabel(label, { exact: false }),
      this.page.getByPlaceholder(label, { exact: false }),
      this.page.locator(`input[name="${label}"], textarea[name="${label}"]`),
    ];
    for (const candidate of candidates) {
      if (await candidate.count()) {
        await this.fillInput(candidate.first(), value);
        return;
      }
    }
    await this.fillInput(this.page.getByRole("textbox").first(), value);
  }

  /** Click a button/link/element identified by visible text. */
  async clickByText(text: string): Promise<void> {
    const byButton = this.page.getByRole("button", { name: text, exact: false });
    if (await byButton.count()) {
      await this.safeClick(byButton.first());
      return;
    }
    const byLink = this.page.getByRole("link", { name: text, exact: false });
    if (await byLink.count()) {
      await this.safeClick(byLink.first());
      return;
    }
    await this.safeClick(this.page.getByText(text, { exact: false }).first());
  }

  /** Assert the page body contains the given text. */
  async expectContainsText(text: string): Promise<void> {
    await expect(this.page.locator("body")).toContainText(text, { timeout: 10_000 });
  }

  /** Assert the current URL contains the given fragment. */
  async expectUrlContains(fragment: string): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(escapeRegExp(fragment)), { timeout: 10_000 });
  }

  /** Assert an element matching the text is visible. */
  async expectVisible(text: string): Promise<void> {
    await expect(this.page.getByText(text, { exact: false }).first()).toBeVisible({ timeout: 10_000 });
  }

  /** Alias kept for generated-script compatibility. */
  async expectVisibleText(text: string): Promise<void> {
    await this.expectVisible(text);
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
