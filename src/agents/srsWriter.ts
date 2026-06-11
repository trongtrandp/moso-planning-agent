import { generateText } from "ai";
import { openrouter } from "../provider.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";
import type { SystemModel } from "../schema/systemModel.js";

export async function srsWriter(model: SystemModel) {
  const sys = readFileSync("prompts/srs-writer.md", "utf8");
  const { text: md } = await generateText({
    model: openrouter(CONFIG.model),
    system: sys,
    prompt: JSON.stringify(model),
  });
  mkdirSync(CONFIG.paths.out, { recursive: true });
  writeFileSync(join(CONFIG.paths.out, "SRS.md"), md);
  console.log("  ✓ SRS.md");
  return md;
}
