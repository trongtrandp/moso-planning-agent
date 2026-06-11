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
let model = await architect(obs, reqs);
let best = model;
let bestV = evaluate(model);
console.log(
  `  ↳ vòng 1: cov ${bestV.cov}% · ungrounded ${bestV.ungrounded} · dangling ${bestV.danglingEdges} · ${bestV.pass ? "PASS" : "FAIL"}`
);

for (let round = 2; round <= MAX_ROUNDS && !bestV.pass; round++) {
  model = await architect(obs, reqs, bestV.feedback);
  const v = evaluate(model);
  console.log(
    `  ↳ vòng ${round}: cov ${v.cov}% · ungrounded ${v.ungrounded} · dangling ${v.danglingEdges} · ${v.pass ? "PASS" : "FAIL"}`
  );
  // Giữ bản tốt nhất: ưu tiên cov cao hơn, rồi ít dangling/ungrounded hơn.
  const better =
    v.cov > bestV.cov ||
    (v.cov === bestV.cov &&
      v.danglingEdges + v.ungrounded < bestV.danglingEdges + bestV.ungrounded);
  if (better) {
    best = model;
    bestV = v;
  }
}
model = best;
console.log(
  `  ⇒ chọn bản tốt nhất: cov ${bestV.cov}% · ${bestV.pass ? "PASS" : "FAIL (đã hết " + MAX_ROUNDS + " vòng)"}`
);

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
