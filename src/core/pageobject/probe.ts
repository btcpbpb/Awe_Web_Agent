import { chromium } from "@playwright/test";
import { attemptAdminLogin } from "../browser/login.js";
import type { RunConfig } from "../types.js";

export interface ProbeElement {
  tag: string;
  type?: string;
  role?: string;
  text?: string;
  name?: string;
  id?: string;
  placeholder?: string;
  ariaLabel?: string;
  href?: string;
}

export interface ProbeResult {
  url: string;
  title: string;
  elements: ProbeElement[];
}

export class ProbeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProbeError";
  }
}

/**
 * Open a page (logging in first) and collect interactive elements' roles, text
 * and attributes so the LLM can generate accurate, locator-backed Page Objects.
 * Throws if the page is unreachable — we never generate guessed POs.
 */
export async function probePage(targetUrl: string, config: RunConfig): Promise<ProbeResult> {
  const browser = await chromium.launch({ headless: config.headless ?? true });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const login = await attemptAdminLogin(page, config);
    if (!login.success) {
      throw new ProbeError(`探查前登录失败: ${login.message}`);
    }
    const absolute = /^https?:\/\//i.test(targetUrl)
      ? targetUrl
      : new URL(targetUrl || "/", config.baseUrl).toString();
    try {
      await page.goto(absolute, { waitUntil: "domcontentloaded", timeout: 30_000 });
      await page.waitForLoadState("networkidle").catch(() => undefined);
    } catch (err) {
      throw new ProbeError(`目标页面不可访问 (${absolute}): ${(err as Error).message}`);
    }
    const title = await page.title();
    const elements = await page.evaluate(collectInteractiveElements);
    await context.close();
    return { url: absolute, title, elements: elements.slice(0, 80) };
  } finally {
    await browser.close();
  }
}

// Serialized into the browser context.
function collectInteractiveElements(): ProbeElement[] {
  const selectors =
    "input, textarea, select, button, a, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
  const nodes = Array.from(document.querySelectorAll(selectors));
  const out: ProbeElement[] = [];
  for (const el of nodes) {
    const he = el as HTMLElement;
    const style = window.getComputedStyle(he);
    if (style.display === "none" || style.visibility === "hidden") continue;
    const rect = he.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    out.push({
      tag: he.tagName.toLowerCase(),
      type: he.getAttribute("type") ?? undefined,
      role: he.getAttribute("role") ?? undefined,
      text: (he.innerText || he.textContent || "").trim().slice(0, 60) || undefined,
      name: he.getAttribute("name") ?? undefined,
      id: he.id || undefined,
      placeholder: he.getAttribute("placeholder") ?? undefined,
      ariaLabel: he.getAttribute("aria-label") ?? undefined,
      href: he.getAttribute("href") ?? undefined,
    });
  }
  return out;
}
