# MOSO Planning Agent — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pipeline Node.js gồm 7 mắt xích tự động crawl moso.vn → suy luận → sinh System Model → xuất SRS.md + knowledge-graph.json + dashboard.html + validation-report.md.

**Architecture:** Sequential pipeline. Crawler (Playwright, cache ra disk) → 3 agent BMAD (Analyst→PM→Architect) kết tinh System Model → 2 nhánh render (SRS Writer, Graph Builder) → Critic validate. System Model là single source of truth; KG là projection của nó nên SRS ⇄ KG luôn nhất quán. Mọi phần tử mang `evidence[]` (Observed vs Inferred).

**Tech Stack:** Node.js + TypeScript, **Vercel AI SDK (`ai` + `@ai-sdk/google`, Gemini 2.0 Flash — free tier)**, `playwright`, `zod`, `vis-network` (CDN trong HTML tĩnh), `tsx` để chạy.

> **Commit:** gôm theo task lớn — mỗi Task = 1 commit (không commit từng mini-step).

---

## File Structure

| File | Trách nhiệm |
|---|---|
| `package.json`, `tsconfig.json`, `.env.example` | scaffold, deps, config |
| `src/config.ts` | model id, seed URLs, paths, token guard |
| `src/schema/evidence.ts` | zod Evidence (Observed/Inferred) |
| `src/schema/systemModel.ts` | zod System Model |
| `src/schema/graph.ts` | zod Knowledge Graph |
| `src/harvest/pageStore.ts` | đọc/ghi `.cache/pages/*.json` |
| `src/harvest/crawler.ts` | Playwright crawl ~15 trang, bắt XHR |
| `src/agents/runAgent.ts` | wrapper gọi Claude SDK + parse JSON + zod validate |
| `src/agents/analyst.ts` `pm.ts` `architect.ts` | pha BMAD → System Model |
| `src/agents/srsWriter.ts` | System Model → SRS.md |
| `src/agents/graphBuilder.ts` | System Model → knowledge-graph.json |
| `src/agents/critic.ts` | validate + coverage → validation-report.md |
| `src/render/dashboard.ts` | KG → dashboard.html |
| `src/index.ts` | orchestrator CLI: `--live` / `--harvest` flags |
| `prompts/*.md` | prompt tách riêng cho từng agent |

---

## Task 1: Scaffold project

**Files:**
- Create: `package.json`, `tsconfig.json`, `.env.example`, `.gitignore`, `src/config.ts`

- [ ] **Step 1: package.json**

```json
{
  "name": "moso-planning-agent",
  "type": "module",
  "scripts": {
    "harvest": "tsx src/index.ts --harvest",
    "start": "tsx src/index.ts"
  },
  "dependencies": {
    "ai": "^4.0.0",
    "@ai-sdk/google": "^1.0.0",
    "playwright": "^1.48.0",
    "zod": "^3.23.0",
    "dotenv": "^16.4.0"
  },
  "devDependencies": { "tsx": "^4.19.0", "typescript": "^5.6.0", "@types/node": "^22.0.0" }
}
```

- [ ] **Step 2: tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "ES2022", "moduleResolution": "bundler",
    "strict": true, "esModuleInterop": true, "skipLibCheck": true,
    "resolveJsonModule": true, "outDir": "dist"
  },
  "include": ["src"]
}
```

- [ ] **Step 3: .env.example + .gitignore**

`.env.example`:
```
GOOGLE_GENERATIVE_AI_API_KEY=AIza-xxx
```
`.gitignore`:
```
node_modules/
dist/
.env
.cache/agents/
output/
```

- [ ] **Step 4: src/config.ts**

```typescript
export const CONFIG = {
  model: "gemini-2.0-flash",
  target: "https://moso.vn",
  seedPaths: ["/", "/quyen-loi-moi-gioi", "/tin-tuc-bat-dong-san",
    "/chinh-sach-bao-mat", "/tai-ung-dung"],
  maxPages: 15,
  paths: { pages: ".cache/pages", agents: ".cache/agents", out: "output" },
} as const;
```

- [ ] **Step 5: Install & commit**

```bash
npm install && npx playwright install chromium
git add -A && git commit -m "chore: scaffold moso-planning-agent"
```

---

## Task 2: Schemas (zod)

**Files:**
- Create: `src/schema/evidence.ts`, `src/schema/systemModel.ts`, `src/schema/graph.ts`

- [ ] **Step 1: src/schema/evidence.ts**

```typescript
import { z } from "zod";

export const Evidence = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("observed"), url: z.string(), snippet: z.string() }),
  z.object({ kind: z.literal("inferred"), confidence: z.number().min(0).max(1),
    reasoning: z.string(), signals: z.array(z.string()) }),
]);
export type Evidence = z.infer<typeof Evidence>;
```

- [ ] **Step 2: src/schema/systemModel.ts**

```typescript
import { z } from "zod";
import { Evidence } from "./evidence.js";

const Ev = z.array(Evidence);
export const SystemModel = z.object({
  meta: z.object({ target: z.string(), generatedAt: z.string(), pagesCrawled: z.number() }),
  actors: z.array(z.object({ id: z.string(), name: z.string(), evidence: Ev })),
  features: z.array(z.object({ id: z.string(), name: z.string(),
    actors: z.array(z.string()), evidence: Ev })),
  modules: z.array(z.object({ id: z.string(), name: z.string(),
    visibility: z.enum(["observed", "inferred"]), evidence: Ev })),
  entities: z.array(z.object({ id: z.string(), name: z.string(),
    fields: z.array(z.string()), evidence: Ev })),
  requirements: z.object({
    functional: z.array(z.object({ id: z.string(), statement: z.string(),
      feature: z.string(), actors: z.array(z.string()),
      priority: z.enum(["must", "should", "could"]), evidence: Ev })),
    nonFunctional: z.array(z.object({ id: z.string(), category: z.string(),
      statement: z.string(), evidence: Ev })),
  }),
  edges: z.array(z.object({ from: z.string(),
    rel: z.enum(["USES", "DEPENDS_ON", "MANAGES", "RELATES_TO", "INTEGRATES"]),
    to: z.string(), evidence: Ev })),
});
export type SystemModel = z.infer<typeof SystemModel>;
```

- [ ] **Step 3: src/schema/graph.ts**

```typescript
import { z } from "zod";
export const KnowledgeGraph = z.object({
  nodes: z.array(z.object({ id: z.string(),
    type: z.enum(["Actor", "Feature", "Module", "DataEntity", "NFR"]),
    label: z.string(), confidence: z.number(), inferred: z.boolean().optional() })),
  edges: z.array(z.object({ source: z.string(), target: z.string(), rel: z.string() })),
});
export type KnowledgeGraph = z.infer<typeof KnowledgeGraph>;
```

- [ ] **Step 4: Commit**

```bash
git add src/schema && git commit -m "feat: add zod schemas for evidence, system model, graph"
```

---

## Task 3: Harvest (Playwright crawler + cache)

**Files:**
- Create: `src/harvest/pageStore.ts`, `src/harvest/crawler.ts`

- [ ] **Step 1: src/harvest/pageStore.ts**

```typescript
import { mkdirSync, writeFileSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";

export type Page = { url: string; text: string; xhr: string[] };

export function savePages(pages: Page[]) {
  mkdirSync(CONFIG.paths.pages, { recursive: true });
  pages.forEach((p, i) =>
    writeFileSync(join(CONFIG.paths.pages, `page-${i}.json`), JSON.stringify(p, null, 2)));
}
export function loadPages(): Page[] {
  return readdirSync(CONFIG.paths.pages)
    .filter(f => f.endsWith(".json"))
    .map(f => JSON.parse(readFileSync(join(CONFIG.paths.pages, f), "utf8")));
}
```

- [ ] **Step 2: src/harvest/crawler.ts**

```typescript
import { chromium } from "playwright";
import { CONFIG } from "../config.js";
import { savePages, type Page } from "./pageStore.js";

export async function crawl(): Promise<Page[]> {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const pages: Page[] = [];
  for (const path of CONFIG.seedPaths) {
    const page = await ctx.newPage();
    const xhr: string[] = [];
    page.on("request", r => { if (["xhr", "fetch"].includes(r.resourceType())) xhr.push(r.url()); });
    try {
      await page.goto(CONFIG.target + path, { waitUntil: "networkidle", timeout: 30000 });
      const text = await page.evaluate(() => document.body.innerText.slice(0, 8000));
      pages.push({ url: CONFIG.target + path, text, xhr: [...new Set(xhr)] });
    } catch (e) { console.warn(`skip ${path}: ${e}`); }
    await page.close();
  }
  await browser.close();
  savePages(pages);
  return pages;
}
```

- [ ] **Step 3: Test crawl thật**

Run: `npx tsx -e "import('./src/harvest/crawler.js').then(m=>m.crawl())"`
Expected: `.cache/pages/page-*.json` xuất hiện, mỗi file có `text` không rỗng.

- [ ] **Step 4: Commit (kèm cache để demo offline)**

```bash
git add src/harvest .cache/pages
git commit -m "feat: add playwright crawler with disk cache"
```

---

## Task 4: runAgent wrapper

**Files:**
- Create: `src/agents/runAgent.ts`

- [ ] **Step 1: src/agents/runAgent.ts**

```typescript
import { generateObject } from "ai";
import { google } from "@ai-sdk/google";
import { mkdirSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ZodType } from "zod";
import { CONFIG } from "../config.js";

// Gọi Gemini qua Vercel AI SDK, ép trả object đúng zod schema, cache theo `name`.
export async function runAgent<T>(
  name: string, system: string, user: string, schema: ZodType<T>
): Promise<T> {
  mkdirSync(CONFIG.paths.agents, { recursive: true });
  const cache = join(CONFIG.paths.agents, `${name}.json`);
  if (existsSync(cache)) return schema.parse(JSON.parse(readFileSync(cache, "utf8")));

  const { object } = await generateObject({
    model: google(CONFIG.model),
    schema,
    system,
    prompt: user,
  });
  writeFileSync(cache, JSON.stringify(object, null, 2));
  return object;
}
```

> `generateObject` tự ép model trả đúng schema và validate — không cần cắt JSON thủ công.
> Các agent analyst/pm dùng schema `z.object({...})` cụ thể (không `z.any()`) để generateObject hoạt động tốt.

- [ ] **Step 2: Commit**

```bash
git add src/agents/runAgent.ts && git commit -m "feat: add gemini agent wrapper (vercel ai sdk) with zod + cache"
```

---

## Task 5: BMAD agents → System Model

**Files:**
- Create: `prompts/analyst.md`, `prompts/pm.md`, `prompts/architect.md`
- Create: `src/agents/analyst.ts`, `src/agents/pm.ts`, `src/agents/architect.ts`

> Mỗi prompt PHẢI yêu cầu: trả về JSON đúng schema, mỗi phần tử kèm `evidence[]`,
> phân biệt `observed` (trích từ trang) vs `inferred` (suy luận, có confidence+reasoning+signals),
> viết tiếng Việt cho các trường nội dung.

- [ ] **Step 1: prompts/analyst.md**

```markdown
Bạn là Analyst (BMAD). Đầu vào: nội dung các trang crawl từ moso.vn.
Nhiệm vụ: liệt kê actors và raw features. Mỗi mục có evidence[].
- observed: trích trực tiếp {url, snippet} từ trang.
- inferred: suy luận domain proptech, kèm {confidence, reasoning, signals}.
Trả về JSON: { "actors": [...], "features": [...] } đúng schema được mô tả.
```

- [ ] **Step 2: prompts/pm.md**

```markdown
Bạn là PM (BMAD). Đầu vào: observations của Analyst.
Nhiệm vụ: sinh functional requirements (FR-xx) + non-functional (NFR-xx) + use cases.
Mỗi FR nối tới feature id, actors, priority (must/should/could), và mang evidence[]
kế thừa hoặc bổ sung. Trả về JSON: { "functional": [...], "nonFunctional": [...] }.
```

- [ ] **Step 3: prompts/architect.md**

```markdown
Bạn là Architect (BMAD). Đầu vào: observations + requirements.
Nhiệm vụ: suy ra modules (gồm cả module ẩn: Valuation/Auth/Payment — đánh dấu
visibility:"inferred"), data entities (fields), và edges (USES/DEPENDS_ON/MANAGES/
RELATES_TO/INTEGRATES). Mọi thứ kèm evidence[].
Trả về JSON đầy đủ object SystemModel (actors+features từ input, cộng modules,
entities, requirements, edges, meta).
```

- [ ] **Step 4: src/agents/analyst.ts**

```typescript
import { z } from "zod";
import { readFileSync } from "node:fs";
import { runAgent } from "./runAgent.js";
import type { Page } from "../harvest/pageStore.js";

const Out = z.object({ actors: z.array(z.any()), features: z.array(z.any()) });
export async function analyst(pages: Page[]) {
  const sys = readFileSync("prompts/analyst.md", "utf8");
  const user = "Trang crawl:\n" + JSON.stringify(pages);
  return runAgent("analyst", sys, user, Out);
}
```

- [ ] **Step 5: src/agents/pm.ts**

```typescript
import { z } from "zod";
import { readFileSync } from "node:fs";
import { runAgent } from "./runAgent.js";

const Out = z.object({ functional: z.array(z.any()), nonFunctional: z.array(z.any()) });
export async function pm(observations: unknown) {
  const sys = readFileSync("prompts/pm.md", "utf8");
  return runAgent("pm", sys, JSON.stringify(observations), Out);
}
```

- [ ] **Step 6: src/agents/architect.ts**

```typescript
import { readFileSync } from "node:fs";
import { runAgent } from "./runAgent.js";
import { SystemModel } from "../schema/systemModel.js";

export async function architect(observations: unknown, requirements: unknown) {
  const sys = readFileSync("prompts/architect.md", "utf8");
  const user = JSON.stringify({ observations, requirements });
  return runAgent("architect", sys, user, SystemModel);
}
```

- [ ] **Step 7: Commit**

```bash
git add prompts src/agents/analyst.ts src/agents/pm.ts src/agents/architect.ts
git commit -m "feat: add BMAD analyst/pm/architect agents -> system model"
```

---

## Task 6: SRS Writer + Graph Builder + dashboard

**Files:**
- Create: `prompts/srs-writer.md`, `src/agents/srsWriter.ts`, `src/agents/graphBuilder.ts`, `src/render/dashboard.ts`

- [ ] **Step 1: prompts/srs-writer.md**

```markdown
Bạn là người soạn SRS. Đầu vào: object SystemModel (JSON).
Xuất tài liệu SRS markdown (tiếng Việt) theo bố cục IEEE 830 rút gọn:
1. Giới thiệu & phạm vi  2. Actors  3. Functional Requirements (bảng: ID|Phát biểu|
Actor|Priority|Evidence)  4. Non-Functional Requirements  5. Modules & Entities.
Cột Evidence ghi rõ observed(url) hay inferred(confidence). CHỈ trả về markdown.
```

- [ ] **Step 2: src/agents/srsWriter.ts**

```typescript
import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";
import type { SystemModel } from "../schema/systemModel.js";

export async function srsWriter(model: SystemModel) {
  const sys = readFileSync("prompts/srs-writer.md", "utf8");
  const { text: md } = await generateText({
    model: google(CONFIG.model),
    system: sys,
    prompt: JSON.stringify(model),
  });
  mkdirSync(CONFIG.paths.out, { recursive: true });
  writeFileSync(join(CONFIG.paths.out, "SRS.md"), md);
  return md;
}
```

- [ ] **Step 3: src/agents/graphBuilder.ts (deterministic projection, không gọi LLM)**

```typescript
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";
import type { SystemModel } from "../schema/systemModel.js";
import type { KnowledgeGraph } from "../schema/graph.js";

const conf = (ev: any[]) => {
  const inf = ev.find(e => e.kind === "inferred");
  return inf ? inf.confidence : 1.0;
};
export function graphBuilder(m: SystemModel): KnowledgeGraph {
  const nodes = [
    ...m.actors.map(a => ({ id: a.id, type: "Actor" as const, label: a.name, confidence: conf(a.evidence) })),
    ...m.features.map(f => ({ id: f.id, type: "Feature" as const, label: f.name, confidence: conf(f.evidence) })),
    ...m.modules.map(x => ({ id: x.id, type: "Module" as const, label: x.name,
      confidence: conf(x.evidence), inferred: x.visibility === "inferred" })),
    ...m.entities.map(e => ({ id: e.id, type: "DataEntity" as const, label: e.name, confidence: conf(e.evidence) })),
  ];
  const edges = m.edges.map(e => ({ source: e.from, target: e.to, rel: e.rel }));
  const g = { nodes, edges };
  mkdirSync(CONFIG.paths.out, { recursive: true });
  writeFileSync(join(CONFIG.paths.out, "knowledge-graph.json"), JSON.stringify(g, null, 2));
  return g;
}
```

- [ ] **Step 4: src/render/dashboard.ts**

```typescript
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";
import type { KnowledgeGraph } from "../schema/graph.js";

const COLOR: Record<string, string> = { Actor: "#4e79a7", Feature: "#59a14f",
  Module: "#e15759", DataEntity: "#f28e2b", NFR: "#76b7b2" };

export function renderDashboard(g: KnowledgeGraph) {
  const nodes = g.nodes.map(n => ({ id: n.id, label: n.label, group: n.type,
    color: COLOR[n.type], opacity: n.confidence, shapeProperties: { borderDashes: n.inferred } }));
  const html = `<!doctype html><html><head><meta charset="utf-8">
<script src="https://unpkg.com/vis-network/standalone/umd/vis-network.min.js"></script>
<style>#net{height:100vh}</style></head><body><div id="net"></div><script>
const data={nodes:new vis.DataSet(${JSON.stringify(nodes)}),
edges:new vis.DataSet(${JSON.stringify(g.edges.map(e => ({ from: e.source, to: e.target, label: e.rel, arrows: "to" })))})};
new vis.Network(document.getElementById("net"),data,{physics:{stabilization:true}});
</script></body></html>`;
  mkdirSync(CONFIG.paths.out, { recursive: true });
  writeFileSync(join(CONFIG.paths.out, "dashboard.html"), html);
}
```

- [ ] **Step 5: Commit**

```bash
git add prompts/srs-writer.md src/agents/srsWriter.ts src/agents/graphBuilder.ts src/render/dashboard.ts
git commit -m "feat: add SRS writer, graph projection, dashboard renderer"
```

---

## Task 7: Critic + Orchestrator

**Files:**
- Create: `src/agents/critic.ts`, `src/index.ts`

- [ ] **Step 1: src/agents/critic.ts (deterministic check, không gọi LLM)**

```typescript
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";
import type { SystemModel } from "../schema/systemModel.js";

export function critic(m: SystemModel) {
  const frs = m.requirements.functional;
  const ungrounded = frs.filter(f => !f.evidence || f.evidence.length === 0);
  const observed = frs.filter(f => f.evidence?.some(e => e.kind === "observed")).length;
  const ids = new Set([...m.actors, ...m.features, ...m.modules, ...m.entities].map(x => x.id));
  const danglingEdges = m.edges.filter(e => !ids.has(e.from) || !ids.has(e.to));
  const cov = frs.length ? Math.round((observed / frs.length) * 100) : 0;
  const report = `# Validation Report

- Tổng FR: ${frs.length}
- FR có bằng chứng Observed: ${observed} (${cov}% coverage)
- FR suy luận (Inferred): ${frs.length - observed}
- FR thiếu bằng chứng (ungrounded): ${ungrounded.length}
${ungrounded.map(f => `  - ⚠️ ${f.id}: ${f.statement}`).join("\n")}
- Edge trỏ tới node không tồn tại: ${danglingEdges.length}
${danglingEdges.map(e => `  - ⚠️ ${e.from} -> ${e.to}`).join("\n")}
`;
  mkdirSync(CONFIG.paths.out, { recursive: true });
  writeFileSync(join(CONFIG.paths.out, "validation-report.md"), report);
  return { cov, ungrounded: ungrounded.length, danglingEdges: danglingEdges.length };
}
```

- [ ] **Step 2: src/index.ts (orchestrator)**

```typescript
import "dotenv/config";
import { crawl } from "./harvest/crawler.js";
import { loadPages } from "./harvest/pageStore.js";
import { analyst } from "./agents/analyst.js";
import { pm } from "./agents/pm.js";
import { architect } from "./agents/architect.js";
import { srsWriter } from "./agents/srsWriter.js";
import { graphBuilder } from "./agents/graphBuilder.js";
import { critic } from "./agents/critic.js";
import { renderDashboard } from "./render/dashboard.js";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "./config.js";

const args = process.argv.slice(2);
const pages = (args.includes("--live") || args.includes("--harvest")) ? await crawl() : loadPages();
if (args.includes("--harvest")) { console.log(`✅ harvested ${pages.length} pages`); process.exit(0); }

const obs = await analyst(pages);
const reqs = await pm(obs);
const model = await architect(obs, reqs);
writeFileSync(join(CONFIG.paths.out, "system-model.json"), JSON.stringify(model, null, 2));

await srsWriter(model);
const graph = graphBuilder(model);
renderDashboard(graph);
const r = critic(model);
console.log(`✅ Done. Coverage ${r.cov}%, ungrounded ${r.ungrounded}, dangling ${r.danglingEdges}`);
console.log(`📄 output/SRS.md  📊 output/dashboard.html`);
```

- [ ] **Step 3: Chạy full pipeline**

Run: `npm start`
Expected: `output/` có `system-model.json`, `SRS.md`, `knowledge-graph.json`, `dashboard.html`, `validation-report.md`; console in coverage %.

- [ ] **Step 4: Commit**

```bash
git add src/agents/critic.ts src/index.ts package.json
git commit -m "feat: add critic validator and pipeline orchestrator"
```

---

## Self-Review

**Spec coverage:** 7 mắt xích spec → Task 3 (crawler), Task 5 (analyst/pm/architect→System Model),
Task 6 (SRS writer, graph builder, dashboard), Task 7 (critic). Evidence Layer → schema Task 2 +
ràng buộc trong prompts Task 5. Cache offline → Task 3 Step 4. ✅ Đủ.

**Lưu ý thực thi:** nếu agent trả JSON sai schema, zod throw — xóa file cache tương ứng trong
`.cache/agents/` rồi chạy lại, hoặc tinh chỉnh prompt. Crawler có thể fail vài path (đã try/catch);
cần ≥3 trang có text để pipeline có dữ liệu.

**Bảo mật:** thẻ `<script>` vis-network nên thêm `integrity="sha384-..." crossorigin="anonymous"`
(SRI) khi implement, tránh rủi ro CDN bị thay đổi — lấy hash từ trang unpkg của phiên bản pin.




