import { chromium } from "playwright";
import { CONFIG } from "../config.js";
import { savePages, type Page } from "./pageStore.js";

export async function crawl(): Promise<Page[]> {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
      "(KHTML, like Gecko) Chrome/120.0 Safari/537.36",
  });
  const pages: Page[] = [];
  for (const path of CONFIG.seedPaths) {
    const page = await ctx.newPage();
    const xhr: string[] = [];
    page.on("request", (r) => {
      if (["xhr", "fetch"].includes(r.resourceType())) xhr.push(r.url());
    });
    try {
      await page.goto(CONFIG.target + path, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      // SPA: chờ network lắng + JS render, nhưng không treo nếu polling liên tục
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(1500);
      const text = await page.evaluate(
        (limit) => document.body.innerText.slice(0, limit),
        CONFIG.pageCharLimit
      );
      pages.push({ url: CONFIG.target + path, text, xhr: [...new Set(xhr)] });
      console.log(`  ✓ ${path} (${text.length} chars, ${xhr.length} xhr)`);
    } catch (e) {
      console.warn(`  ✗ skip ${path}: ${(e as Error).message}`);
    }
    await page.close();
  }
  await browser.close();
  savePages(pages);
  return pages;
}
