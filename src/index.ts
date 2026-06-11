import "dotenv/config";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "./config.js";
import { crawl } from "./harvest/crawler.js";
import { loadPages } from "./harvest/pageStore.js";
import { analyst } from "./agents/analyst.js";
import { pm } from "./agents/pm.js";
import { architect } from "./agents/architect.js";
import { srsWriter } from "./agents/srsWriter.js";
import { graphBuilder } from "./agents/graphBuilder.js";
import { critic, evaluate } from "./agents/critic.js";
import { renderDashboard } from "./render/dashboard.js";

const args = process.argv.slice(2);

console.log("🏠 MOSO Planning Agent\n");

// Pha 0 — Harvest
console.log("⓪ Harvest");
const live = args.includes("--live") || args.includes("--harvest");
const pages = live ? await crawl() : loadPages();
if (args.includes("--harvest")) {
  console.log(`\n✅ Harvested ${pages.length} pages → ${CONFIG.paths.pages}`);
  process.exit(0);
}
if (pages.length === 0) {
  console.error(
    "✗ Chưa có trang nào trong cache. Chạy `npm run harvest` trước (cần mạng)."
  );
  process.exit(1);
}
console.log(`  → ${pages.length} pages\n`);

// Pha 1 — Agentic Planning (BMAD) với vòng lặp Architect ⇄ Critic
console.log("① Agentic Planning (BMAD)");
const obs = await analyst(pages);
const reqs = await pm(obs);

const MAX_ROUNDS = 3;
// Tổng "lỗ hổng" của model — càng thấp càng tốt (gồm evidence + completeness đồ thị).
const gaps = (v: ReturnType<typeof evaluate>) =>
  v.ungrounded +
  v.danglingEdges +
  v.featuresNoActor +
  v.featuresNoModule +
  v.entitiesNoManager +
  Math.max(0, 80 - v.cov); // thiếu coverage cũng tính là lỗ hổng
const fmt = (v: ReturnType<typeof evaluate>) =>
  `cov ${v.cov}% · ungrounded ${v.ungrounded} · dangling ${v.danglingEdges} · F-noActor ${v.featuresNoActor} · F-noModule ${v.featuresNoModule} · E-noMgr ${v.entitiesNoManager} · ${v.pass ? "PASS" : "FAIL"}`;

let model = await architect(obs, reqs);
let best = model;
let bestV = evaluate(model);
console.log(`  ↳ vòng 1: ${fmt(bestV)}`);

for (let round = 2; round <= MAX_ROUNDS && !bestV.pass; round++) {
  model = await architect(obs, reqs, bestV.feedback);
  const v = evaluate(model);
  console.log(`  ↳ vòng ${round}: ${fmt(v)}`);
  // Giữ bản tốt nhất: ít lỗ hổng nhất; hòa thì chọn đồ thị dày hơn (nhiều edge hơn).
  const better =
    gaps(v) < gaps(bestV) ||
    (gaps(v) === gaps(bestV) && model.edges.length > best.edges.length);
  if (better) {
    best = model;
    bestV = v;
  }
}
model = best;
console.log(
  `  ⇒ chọn bản tốt nhất: ${fmt(bestV)}${bestV.pass ? "" : ` (đã hết ${MAX_ROUNDS} vòng)`}`
);

// Khi đạt PASS, ghi đè cache architect bằng bản thắng → lần chạy sau load thẳng, 0 API call.
// (Các vòng retry chạy bypassCache nên không tự ghi; chỉ "đóng băng" bản đã đạt chuẩn ở đây.)
if (bestV.pass) {
  writeFileSync(
    join(CONFIG.paths.agents, "architect.json"),
    JSON.stringify(best, null, 2)
  );
  console.log("  ✓ cache architect (bản PASS)");
}

model.meta = {
  target: CONFIG.target,
  generatedAt: new Date().toISOString(),
  pagesCrawled: pages.length,
};
mkdirSync(CONFIG.paths.out, { recursive: true });
writeFileSync(
  join(CONFIG.paths.out, "system-model.json"),
  JSON.stringify(model, null, 2)
);
console.log("  ✓ system-model.json\n");

// Pha 2 — Render (SRS + KG) + Critic
console.log("② Render & Validate");
await srsWriter(model);
const graph = graphBuilder(model);
renderDashboard(graph);
const r = critic(model);

console.log(
  `\n✅ Done. Coverage ${r.cov}% · ungrounded ${r.ungrounded} · dangling ${r.danglingEdges}`
);
console.log("📄 output/SRS.md  📊 output/dashboard.html");
