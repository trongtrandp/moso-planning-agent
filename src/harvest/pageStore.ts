import {
  mkdirSync,
  writeFileSync,
  readdirSync,
  readFileSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";

export type Page = { url: string; text: string; xhr: string[] };

export function savePages(pages: Page[]) {
  mkdirSync(CONFIG.paths.pages, { recursive: true });
  pages.forEach((p, i) =>
    writeFileSync(
      join(CONFIG.paths.pages, `page-${i}.json`),
      JSON.stringify(p, null, 2)
    )
  );
}

export function loadPages(): Page[] {
  if (!existsSync(CONFIG.paths.pages)) return [];
  return readdirSync(CONFIG.paths.pages)
    .filter((f) => f.endsWith(".json"))
    .map((f) =>
      JSON.parse(readFileSync(join(CONFIG.paths.pages, f), "utf8"))
    );
}
