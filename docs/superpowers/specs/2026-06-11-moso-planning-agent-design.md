# Design Spec — MOSO Planning Agent

**Date:** 2026-06-11
**Topic:** Agent tự động phân tích hệ thống & sinh SRS + Knowledge Graph cho moso.vn
**Method:** Kết hợp BMAD Method (Agentic Planning) + Understand-Anything (knowledge graph pipeline)

---

## 1. Bối cảnh & Mục tiêu

### Bài toán
Áp dụng Agent trong giai đoạn **Planning**: xây dựng một agent pipeline tự động
phân tích một hệ thống và sinh ra hai output — **tài liệu SRS** và **Knowledge
Graph** — bằng cách kết hợp BMAD Method với Understand-Anything. Áp dụng luồng đó
để phân tích features của `https://moso.vn/` (nền tảng AI Proptech BĐS).

### Ba thành phần
- **BMAD Method** — framework agentic 2 pha. Pha *Agentic Planning* dùng đội agent
  chuyên biệt (Analyst → PM → Architect → UX → PO) để sinh PRD/SRS, kiến trúc,
  epics/stories có nhúng ngữ cảnh.
- **Understand-Anything** — pipeline multi-agent quét *codebase* rồi dựng
  knowledge graph (file/function/class/dependency) + dashboard tương tác.
- **moso.vn** — sản phẩm public (web + app), KHÔNG có source code. Nền tảng tìm/đăng
  tin nhà đất, xác thực "nhà thật–giá thật–địa chỉ thật", tra cứu giá, thẩm định,
  hỗ trợ vay, mạng lưới môi giới + hoa hồng.

### Nghịch lý cốt lõi & cách giải
Understand-Anything sinh ra để "ăn" source code, nhưng moso.vn là black-box. Giải
pháp: **chuyển hệ (paradigm shift)** cơ chế của Understand-Anything từ code-domain
sang product-domain, lấy nguồn đầu vào là *web quan sát được + suy luận domain* thay
vì AST của code.

---

## 2. Các quyết định đã chốt

| # | Quyết định | Lựa chọn |
|---|-----------|----------|
| 1 | Nguồn dữ liệu | **Hybrid**: crawl web public + suy luận domain (lấp module ẩn) |
| 2 | Deliverable trọng tâm | **Agent pipeline chạy được**; SRS + KG là output pipeline tự sinh |
| 3 | Nền thực thi | **Node.js** + Vercel AI SDK (`ai`) + Gemini 2.0 Flash (free tier) |
| 4 | Phạm vi crawl | Sitemap nông (~10–20 trang) |
| 5 | Cách ghép 2 framework | **Sequential** với **System Model trung gian** làm single source of truth |
| 6 | Cải tiến chống hallucination | **Evidence Layer 2 tầng** (Observed vs Inferred) |
| 7 | Self-reflection | **Critic/Validator Agent** kiểm nhất quán + coverage |
| 8 | Mặc định | Cache crawl ra disk (demo offline) + bảng ánh xạ paradigm U-A |

**Phạm vi loại trừ (YAGNI):** đa nguồn bằng chứng (app store/job ad), UX/Journey
Agent, human-in-the-loop gate, PO/epic-sharding — bỏ để giữ pipeline gọn, đúng
trọng tâm bài thi. Có thể nhắc như "hướng mở rộng" khi thuyết trình.

---

## 3. Kiến trúc pipeline (7 mắt xích)

```
[ Pha 0: HARVEST — chạy trước, cache ra disk ]
moso.vn ──Playwright──▶ .cache/pages/*.json  (HTML, text, routes, XHR/API)
     │                   mỗi trang có {url, snippet} → nguồn Observed evidence
     ▼  (pipeline đọc từ cache → deterministic)
┌────────────────────────────────────────────────────────────────┐
│ Pha 1: AGENTIC PLANNING (BMAD)                                 │
│  ② Analyst ──▶ ③ PM ──▶ ④ Architect                          │
│   observations  FR+NFR    modules(+ẩn), entities, dataflow     │
│   mỗi bước đính evidence[] vào từng phần tử                    │
└──────────────────────────┬─────────────────────────────────────┘
                          ▼
                ╔════════════════════════════╗
                ║   SYSTEM MODEL (JSON)      ║ ◀── single source of truth
                ║  actors, features, FR/NFR, ║
                ║  modules, entities, edges, ║
                ║  + evidence & confidence   ║
                ╚════╤═══════════════╤═══════╝
                     │               │
       ┌─────────────┘               └─────────────┐
       ▼                                           ▼
  ⑤ SRS Writer                              ⑥ Graph Builder
  → SRS.md (IEEE 830/BMAD,                  → knowledge-graph.json
    mỗi FR có cột Evidence)                    + dashboard.html
       │                                           │
       └─────────────────┬─────────────────────────┘
                         ▼
                ⑦ CRITIC / VALIDATOR Agent
                - SRS ⇄ System Model ⇄ KG khớp?
                - FR nào ungrounded? → gắn cờ
                - tính COVERAGE: %Observed vs %Inferred
                → validation-report.md
```

### Trách nhiệm từng mắt xích
- **⓪ Crawler** — tool thuần (Playwright), không gọi LLM. Crawl ~15 trang đại diện,
  bắt XHR/fetch để lộ API endpoint, lưu cache.
- **② Analyst** — quan sát + suy luận domain → observations (phân loại Observed vs
  Inferred).
- **③ PM** — chuyển observations thành FR + NFR + use cases.
- **④ Architect** — suy ra modules (cả module ẩn), data entities, edges → kết tinh
  thành **System Model**.
- **⑤ SRS Writer** — render System Model thành SRS.md (mỗi FR kèm cột Evidence).
- **⑥ Graph Builder** — *chiếu* System Model thành knowledge-graph.json (không tạo
  node mới) → đảm bảo KG ⇄ SRS nhất quán.
- **⑦ Critic** — validate nhất quán 3 chiều, gắn cờ FR thiếu bằng chứng, tính coverage.

### Ánh xạ hai framework (trả lời "dùng U-A ở đâu?")

| Khía cạnh | BMAD | Understand-Anything |
|---|---|---|
| Mắt xích | ②③④ Analyst→PM→Architect = pha Agentic Planning | ⓪ Harvest + ⑥ Graph Builder = quét nguồn → KG + dashboard |
| Paradigm shift (code→product) | — | `file→Module`, `function→Feature/Capability`, `import→DEPENDS_ON`, `class→DataEntity` |
| Self-reflection | BMAD vốn có human refinement gate | ⑦ Critic = phiên bản tự động của gate đó |

Bảng paradigm-shift là luận điểm chống lại phản biện "chỉ dán nhãn": ta **chuyển hệ**
cơ chế của U-A từ code-domain sang product-domain, không chỉ mượn tên file output.

---

## 4. Schema dữ liệu

Ba schema khóa chặt nhau: **Evidence ⊂ System Model**, **KG = projection của System Model**.

### 4.1 Evidence — kiểu nền

```jsonc
// Observed: trích trực tiếp từ trang đã crawl
{ "kind": "observed", "url": "https://moso.vn/quyen-loi-moi-gioi",
  "snippet": "Nhận 100% hoa hồng khi khách mua liên hệ trực tiếp" }

// Inferred: suy luận domain, phải nêu lý do + tín hiệu
{ "kind": "inferred", "confidence": 0.5,
  "reasoning": "Có tra cứu giá + thẩm định BĐS ⇒ cần engine định giá phía sau",
  "signals": ["trang chủ nhắc 'tra cứu giá nhà'", "'thẩm định BĐS'"] }
```

`confidence` ∈ [0,1]; Observed mặc định = 1.0. Đây là field khiến SRS *bảo vệ được*.

### 4.2 System Model — single source of truth

```jsonc
{
  "meta": { "target": "https://moso.vn", "generatedAt": "...", "pagesCrawled": 14 },
  "actors":   [ { "id": "buyer", "name": "Người mua", "evidence": [ ... ] }, ... ],
  "features": [ { "id": "F07", "name": "Tra cứu / định giá BĐS",
                  "actors": ["buyer"], "evidence": [ {observed}, {inferred} ] }, ... ],
  "modules":  [ { "id": "M_VALUATION", "name": "Valuation Engine (AI)",
                  "visibility": "inferred", "evidence": [ {inferred conf 0.5} ] }, ... ],
  "entities": [ { "id": "E_LISTING", "name": "Listing",
                  "fields": ["title","price","address","status"], "evidence": [...] }, ... ],
  "requirements": {
    "functional":   [ { "id": "FR-01", "statement": "...", "feature": "F01",
                        "actors": ["broker"], "priority": "must", "evidence": [...] } ],
    "nonFunctional":[ { "id": "NFR-01", "category": "Trust", "statement": "...",
                        "evidence": [...] } ]
  },
  "edges": [ { "from": "F07", "rel": "DEPENDS_ON", "to": "M_VALUATION", "evidence": [...] }, ... ]
}
```

Mọi phần tử mang `evidence[]`. Critic dùng chính field này để gắn cờ ungrounded.

### 4.3 Knowledge Graph — derive từ System Model

```jsonc
{
  "nodes": [
    { "id": "buyer", "type": "Actor", "label": "Người mua", "confidence": 1.0 },
    { "id": "M_VALUATION", "type": "Module", "label": "Valuation Engine",
      "confidence": 0.5, "inferred": true }, ...
  ],
  "edges": [ { "source": "F07", "target": "M_VALUATION", "rel": "DEPENDS_ON" } ]
}
```

- **Node types:** `Actor · Feature · Module · DataEntity · NFR` (+ tùy chọn `ExternalSystem`)
- **Edge types:** `USES · DEPENDS_ON · MANAGES · RELATES_TO · INTEGRATES`
- Node hiển thị màu/độ mờ theo `confidence` — node inferred nhạt hơn, nhìn biết ngay
  "đây là suy luận". Đúng tinh thần *graph dạy được, không phải graph gây ấn tượng*.

---

## 5. Cấu trúc project

```
moso-planning-agent/
├── package.json
├── .env.example                 # GOOGLE_GENERATIVE_AI_API_KEY
├── README.md                    # cách chạy + bảng ánh xạ paradigm U-A
├── src/
│   ├── index.ts                 # CLI entry: orchestrator điều phối 7 mắt xích
│   ├── config.ts                # model, seed URLs, paths, token guard
│   ├── harvest/
│   │   ├── crawler.ts           # ⓪ Playwright: crawl ~15 trang, bắt XHR → cache
│   │   └── pageStore.ts         # đọc/ghi .cache/pages/*.json
│   ├── agents/
│   │   ├── runAgent.ts          # wrapper Vercel AI SDK generateObject (zod-out)
│   │   ├── analyst.ts           # ② observations
│   │   ├── pm.ts                # ③ FR + NFR + use cases
│   │   ├── architect.ts         # ④ modules + entities + edges → System Model
│   │   ├── srsWriter.ts         # ⑤ System Model → SRS.md
│   │   ├── graphBuilder.ts      # ⑥ System Model → knowledge-graph.json
│   │   └── critic.ts            # ⑦ validate + coverage + cờ ungrounded
│   ├── schema/
│   │   ├── evidence.ts          # zod schema Evidence
│   │   ├── systemModel.ts       # zod schema System Model
│   │   └── graph.ts             # zod schema Knowledge Graph
│   └── render/
│       └── dashboard.ts         # KG json → dashboard.html (vis-network)
├── prompts/                     # tách prompt khỏi code
│   ├── analyst.md  pm.md  architect.md  srs-writer.md  critic.md
├── .cache/pages/                # HTML/text/XHR đã crawl (commit để demo offline)
└── output/
    ├── system-model.json        # tài sản trung tâm
    ├── SRS.md                   # SRS có cột Evidence
    ├── knowledge-graph.json     # KG (projection của System Model)
    ├── dashboard.html           # mở browser, pan/zoom/search/lọc theo confidence
    └── validation-report.md     # coverage %, danh sách FR ungrounded
```

**Lựa chọn kỹ thuật:** dùng **zod** validate output mỗi agent (LLM trả sai schema →
bắt lỗi tại chỗ); dashboard dùng **vis-network** nhúng CDN trong 1 file HTML tĩnh,
không cần server.

---

## 6. Cách chạy & demo

```bash
npm install
cp .env.example .env          # điền GOOGLE_GENERATIVE_AI_API_KEY

# Pha 0 — crawl thật (1 lần; có thể bỏ qua vì .cache đã commit)
npm run harvest               # hoặc: npm start -- --live

# Pipeline — đọc từ cache, deterministic
npm start                     # chạy ②→⑦, sinh toàn bộ output/

open output/dashboard.html
```

`.cache/pages/` được commit sẵn → giám khảo không cần mạng, không sợ anti-bot lúc chấm.

---

## 7. Rủi ro & phòng ngừa

| Rủi ro | Phòng ngừa |
|---|---|
| Anti-bot / SPA render JS lúc demo | Tách crawl khỏi pipeline + **cache ra disk**; pipeline đọc cache → deterministic |
| SPA không lộ nội dung | Playwright + `waitForNetworkIdle`, bắt XHR/fetch lộ API thật |
| Token budget (20 trang × 5 agent) | Lọc HTML còn text+cấu trúc trước khi nạp; cache output trung gian từng agent |
| Hallucination / bịa feature | **Evidence Layer 2 tầng** + **Critic** gắn cờ ungrounded + coverage metric |
| LLM trả sai schema | **zod** validate tại chỗ, retry nếu fail |
| Crawl fail hoàn toàn | Fixture pages mẫu dự phòng để pipeline vẫn chạy thông |

---

## 8. Điểm mạnh để nhấn khi thuyết trình
- **System Model là single source** → SRS và KG *đảm bảo nhất quán* (luận điểm kiến trúc mạnh nhất).
- **Evidence Layer + coverage metric** → trung thực về độ chắc chắn, chống "bịa có cấu trúc".
- **Critic Agent** → vòng self-reflection, thể hiện tính "agentic".
- **Bảng paradigm-shift** → kết hợp U-A có lý luận, không phải dán nhãn.

## 9. Hướng mở rộng (ngoài scope bài thi)
Đa nguồn bằng chứng (app store review, job ad), UX/Journey Agent, human-in-the-loop
gate, chạy U-A thật lên chính codebase pipeline (meta self-reflection).

