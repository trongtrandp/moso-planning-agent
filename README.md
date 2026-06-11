# MOSO Planning Agent

Agent tự động phân tích hệ thống và sinh **SRS** + **Knowledge Graph** cho
[moso.vn](https://moso.vn) (nền tảng AI Proptech BĐS), bằng cách kết hợp
**BMAD Method** (Agentic Planning) với **Understand-Anything** (knowledge graph pipeline).

## Ý tưởng

moso.vn là sản phẩm public, không có source code. Pipeline crawl web quan sát được
rồi **suy luận domain** để dựng một **System Model** trung gian — single source of truth.
Từ đó render ra SRS và Knowledge Graph nên hai output luôn nhất quán.

Mỗi phần tử mang `evidence[]` 2 tầng: **Observed** (trích từ trang) vs **Inferred**
(suy luận, có confidence) → chống hallucination, có traceability.

## Pipeline (7 mắt xích)

```
moso.vn ─crawl→ [Analyst → PM → Architect] → System Model ─┬→ SRS Writer  → SRS.md
  (cache)         pha BMAD Agentic Planning                ├→ Graph Builder→ knowledge-graph.json + dashboard.html
                                                           └→ Critic      → validation-report.md
```

Ánh xạ paradigm Understand-Anything (code→product): `file→Module`, `function→Feature`,
`import→DEPENDS_ON`, `class→DataEntity`.

## Tech stack

Node.js + TypeScript · **Vercel AI SDK** + **OpenRouter** (model `google/gemini-2.0-flash-001`) ·
Playwright · zod · vis-network.

## Cách chạy

```bash
npm install
npx playwright install chromium
cp .env.example .env          # điền OPENROUTER_API_KEY (lấy tại openrouter.ai/keys)

npm run harvest               # crawl moso.vn → .cache/pages (cần mạng)
npm start                     # chạy pipeline → output/

open output/dashboard.html
```

`--live` để crawl trực tiếp khi chạy pipeline. Cache được commit sẵn để demo offline.

## Output

| File | Nội dung |
|---|---|
| `output/system-model.json` | tài sản trung tâm (actors, features, modules, entities, edges + evidence) |
| `output/SRS.md` | tài liệu SRS (IEEE 830) với cột Evidence |
| `output/knowledge-graph.json` | KG (projection của System Model) |
| `output/dashboard.html` | đồ thị tương tác (màu theo loại, mờ theo confidence, nét đứt = inferred) |
| `output/validation-report.md` | coverage %, FR thiếu bằng chứng |

Xem thiết kế chi tiết: `docs/superpowers/specs/` và kế hoạch: `docs/superpowers/plans/`.
