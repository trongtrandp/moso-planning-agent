import { generateObject } from "ai";
import { openrouter } from "../provider.js";
import {
  mkdirSync,
  existsSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { join } from "node:path";
import type { ZodType } from "zod";
import { CONFIG } from "../config.js";

// Gọi Gemini qua Vercel AI SDK, ép trả object đúng zod schema, cache theo `name`.
// bypassCache=true: bỏ qua cache đọc/ghi (dùng cho các vòng retry của Architect).
// temperature: vòng retry dùng >0 để sinh biến thể (vòng đầu để 0 → output ổn định, cache-able).
export async function runAgent<T>(
  name: string,
  system: string,
  user: string,
  schema: ZodType<T, any, any>,
  bypassCache = false,
  temperature = 0
): Promise<T> {
  mkdirSync(CONFIG.paths.agents, { recursive: true });
  const cache = join(CONFIG.paths.agents, `${name}.json`);
  if (!bypassCache && existsSync(cache)) {
    console.log(`  ↺ ${name} (cached)`);
    return schema.parse(JSON.parse(readFileSync(cache, "utf8")));
  }

  const { object } = await generateObject({
    model: openrouter(CONFIG.model),
    schema,
    system,
    prompt: user,
    temperature,
  });
  if (!bypassCache) writeFileSync(cache, JSON.stringify(object, null, 2));
  console.log(`  ✓ ${name}`);
  return object as T;
}
