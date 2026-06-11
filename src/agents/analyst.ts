import { readFileSync } from "node:fs";
import { runAgent } from "./runAgent.js";
import { Observations } from "../schema/intermediate.js";
import type { Page } from "../harvest/pageStore.js";

export async function analyst(pages: Page[]) {
  const sys = readFileSync("prompts/analyst.md", "utf8");
  const user = "Nội dung các trang crawl từ moso.vn:\n" + JSON.stringify(pages);
  return runAgent("analyst", sys, user, Observations);
}
