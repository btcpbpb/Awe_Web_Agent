import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

/** Directory holding committed Page Object assets. */
export function poDir(workDir: string): string {
  return resolve(workDir, "page-objects");
}

/**
 * Derive a stable page key from a URL: host path slug, e.g.
 * https://app/admin/users → "admin_users". Falls back to "home".
 */
export function pageKeyFromUrl(url: string): string {
  let pathname = url;
  try {
    pathname = new URL(url).pathname;
  } catch {
    /* relative path given */
  }
  const slug = pathname
    .replace(/^\/+|\/+$/g, "")
    .replace(/[^\w\u4e00-\u9fa5/]+/g, "_")
    .replace(/\//g, "_")
    .replace(/_+/g, "_")
    .toLowerCase();
  return slug || "home";
}

/** PascalCase class name for a page key, e.g. "admin_users" → "AdminUsersPage". */
export function classNameFromKey(key: string): string {
  const pascal = key
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");
  return `${pascal || "Home"}Page`;
}

export function poFileName(key: string): string {
  return `${key}.po.ts`;
}

export function poFilePath(workDir: string, key: string): string {
  return join(poDir(workDir), poFileName(key));
}

export class PageObjectRepository {
  constructor(private readonly workDir: string) {}

  has(key: string): boolean {
    return existsSync(poFilePath(this.workDir, key));
  }

  async read(key: string): Promise<string | undefined> {
    const path = poFilePath(this.workDir, key);
    if (!existsSync(path)) return undefined;
    return readFile(path, "utf8");
  }

  async write(key: string, source: string): Promise<string> {
    const dir = poDir(this.workDir);
    await mkdir(dir, { recursive: true });
    const path = poFilePath(this.workDir, key);
    await writeFile(path, source, "utf8");
    return path;
  }
}
