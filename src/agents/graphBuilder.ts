import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";
import type { SystemModel } from "../schema/systemModel.js";
import type { KnowledgeGraph } from "../schema/graph.js";
import type { Evidence } from "../schema/evidence.js";

const conf = (ev: Evidence[]) => {
  const inf = ev.find((e) => e.kind === "inferred");
  return inf ? inf.confidence ?? 0.5 : 1.0;
};

export function graphBuilder(m: SystemModel): KnowledgeGraph {
  const nodes: KnowledgeGraph["nodes"] = [
    ...m.actors.map((a) => ({
      id: a.id,
      type: "Actor" as const,
      label: a.name,
      confidence: conf(a.evidence),
    })),
    ...m.features.map((f) => ({
      id: f.id,
      type: "Feature" as const,
      label: f.name,
      confidence: conf(f.evidence),
    })),
    ...m.modules.map((x) => ({
      id: x.id,
      type: "Module" as const,
      label: x.name,
      confidence: conf(x.evidence),
      inferred: x.visibility === "inferred",
    })),
    ...m.entities.map((e) => ({
      id: e.id,
      type: "DataEntity" as const,
      label: e.name,
      confidence: conf(e.evidence),
    })),
    ...(m.externalSystems ?? []).map((x) => ({
      id: x.id,
      type: "ExternalSystem" as const,
      label: x.name,
      confidence: conf(x.evidence),
    })),
    ...m.requirements.nonFunctional.map((n) => ({
      id: n.id,
      type: "NFR" as const,
      label: `${n.category}: ${n.statement.slice(0, 40)}`,
      confidence: conf(n.evidence),
    })),
  ];
  // Chỉ giữ edge có cả hai đầu là node hợp lệ (loại dangling tự động).
  const ids = new Set(nodes.map((n) => n.id));
  const edges = m.edges
    .filter((e) => ids.has(e.from) && ids.has(e.to))
    .map((e) => ({ source: e.from, target: e.to, rel: e.rel }));
  const g = { nodes, edges };
  mkdirSync(CONFIG.paths.out, { recursive: true });
  writeFileSync(
    join(CONFIG.paths.out, "knowledge-graph.json"),
    JSON.stringify(g, null, 2)
  );
  console.log("  ✓ knowledge-graph.json");
  return g;
}
