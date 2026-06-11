import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";
import type { KnowledgeGraph } from "../schema/graph.js";

const COLOR: Record<string, string> = {
  Actor: "#4e79a7",
  Feature: "#59a14f",
  Module: "#e15759",
  DataEntity: "#f28e2b",
  ExternalSystem: "#b07aa1",
  NFR: "#76b7b2",
};

const SHAPE: Record<string, string> = {
  Actor: "dot",
  Feature: "box",
  Module: "diamond",
  DataEntity: "ellipse",
  ExternalSystem: "hexagon",
  NFR: "triangle",
};

const EDGE_COLOR: Record<string, string> = {
  USES: "#4e79a7",
  DEPENDS_ON: "#e15759",
  MANAGES: "#f28e2b",
  RELATES_TO: "#9c755f",
  INTEGRATES: "#b07aa1",
};

export function renderDashboard(g: KnowledgeGraph) {
  const nodes = g.nodes.map((n) => ({
    id: n.id,
    label: n.label,
    group: n.type,
    shape: SHAPE[n.type] ?? "dot",
    color: {
      background: COLOR[n.type] ?? "#999",
      border: n.inferred ? "#c0392b" : COLOR[n.type] ?? "#666",
    },
    opacity: Math.max(0.45, n.confidence),
    borderWidth: n.inferred ? 3 : 1,
    shapeProperties: { borderDashes: n.inferred ? [6, 4] : false },
    title: `${n.type} · confidence ${Math.round(n.confidence * 100)}%${
      n.inferred ? " · (suy luận)" : ""
    }`,
  }));

  const edges = g.edges.map((e) => ({
    from: e.source,
    to: e.target,
    label: e.rel,
    arrows: "to",
    color: { color: EDGE_COLOR[e.rel] ?? "#aaa", opacity: 0.7 },
    font: { size: 9, align: "middle", color: "#555" },
    smooth: { type: "dynamic" },
  }));

  const stats = g.nodes.reduce<Record<string, number>>((a, n) => {
    a[n.type] = (a[n.type] ?? 0) + 1;
    return a;
  }, {});
  const statLine = Object.entries(stats)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" · ");

  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<title>MOSO Knowledge Graph</title>
<script
  src="https://unpkg.com/vis-network@9.1.9/standalone/umd/vis-network.min.js"
  crossorigin="anonymous"></script>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, Segoe UI, sans-serif; background: #fafafa; }
  #net { height: 100vh; }
  #panel { position: fixed; top: 12px; left: 12px; background: #fff;
    padding: 14px 16px; border: 1px solid #e3e3e3; border-radius: 10px;
    box-shadow: 0 2px 12px rgba(0,0,0,.08); font-size: 12px; z-index: 9; max-width: 280px; }
  #panel h1 { font-size: 14px; margin: 0 0 4px; }
  #panel .sub { color: #888; margin-bottom: 10px; }
  .row { display: flex; align-items: center; gap: 6px; margin: 3px 0; }
  .sw { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
  .sep { border-top: 1px solid #eee; margin: 8px 0; }
  .legend-edge { font-size: 11px; }
  #search { width: 100%; padding: 5px 8px; margin-top: 8px; border: 1px solid #ddd;
    border-radius: 6px; font-size: 12px; }
</style>
</head>
<body>
<div id="panel">
  <h1>🏠 MOSO Knowledge Graph</h1>
  <div class="sub">${statLine} · ${g.edges.length} quan hệ</div>
  <div class="row"><span class="sw" style="background:#4e79a7"></span>Actor (vai trò)</div>
  <div class="row"><span class="sw" style="background:#59a14f"></span>Feature (tính năng)</div>
  <div class="row"><span class="sw" style="background:#e15759"></span>Module (dịch vụ)</div>
  <div class="row"><span class="sw" style="background:#f28e2b"></span>DataEntity (dữ liệu)</div>
  <div class="row"><span class="sw" style="background:#b07aa1"></span>ExternalSystem</div>
  <div class="row"><span class="sw" style="background:#76b7b2"></span>NFR</div>
  <div class="sep"></div>
  <div class="legend-edge">Viền đỏ nét đứt = node <b>suy luận (inferred)</b></div>
  <div class="legend-edge">Độ mờ node = độ tin cậy (confidence)</div>
  <input id="search" placeholder="🔍 Tìm node theo tên...">
</div>
<div id="net"></div>
<script>
  const allNodes = new vis.DataSet(${JSON.stringify(nodes)});
  const data = { nodes: allNodes, edges: new vis.DataSet(${JSON.stringify(edges)}) };
  const net = new vis.Network(document.getElementById("net"), data, {
    nodes: { font: { size: 13, color: "#222" }, size: 16 },
    edges: { width: 1.5 },
    physics: {
      stabilization: true,
      barnesHut: { gravitationalConstant: -8000, springLength: 150, springConstant: 0.04 }
    },
    interaction: { hover: true, tooltipDelay: 120 },
    groups: {
      Actor: {}, Feature: {}, Module: {}, DataEntity: {}, ExternalSystem: {}, NFR: {}
    }
  });
  document.getElementById("search").addEventListener("input", (e) => {
    const q = e.target.value.toLowerCase().trim();
    if (!q) { net.unselectAll(); return; }
    const hits = allNodes.get().filter(n => n.label.toLowerCase().includes(q)).map(n => n.id);
    net.selectNodes(hits);
    if (hits.length) net.focus(hits[0], { scale: 1.1, animation: true });
  });
</script>
</body>
</html>`;

  mkdirSync(CONFIG.paths.out, { recursive: true });
  writeFileSync(join(CONFIG.paths.out, "dashboard.html"), html);
  console.log("  ✓ dashboard.html");
}
