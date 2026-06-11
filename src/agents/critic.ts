import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";
import type { SystemModel } from "../schema/systemModel.js";

// Ngưỡng pass: evidence + tính ĐẦY ĐỦ của đồ thị (quan trọng cho planning).
// Mọi feature phải có actor (USES) + module (DEPENDS_ON); mọi entity phải có module quản lý (MANAGES).
const THRESHOLD = {
  cov: 80,
  ungrounded: 0,
  danglingEdges: 0,
  featuresNoActor: 0,
  featuresNoModule: 0,
  entitiesNoManager: 0,
} as const;

export type Verdict = {
  pass: boolean;
  cov: number;
  ungrounded: number;
  danglingEdges: number;
  featuresNoActor: number;
  featuresNoModule: number;
  entitiesNoManager: number;
  feedback: string;
};

// Đo chất lượng System Model + sinh feedback để Architect sửa ở vòng sau.
export function evaluate(m: SystemModel): Verdict {
  const frs = m.requirements.functional;
  const ungroundedFrs = frs.filter(
    (f) => !f.evidence || f.evidence.length === 0
  );
  const observed = frs.filter((f) =>
    f.evidence?.some((e) => e.kind === "observed")
  ).length;
  const ids = new Set(
    [
      ...m.actors,
      ...m.features,
      ...m.modules,
      ...m.entities,
      ...(m.externalSystems ?? []),
    ].map((x) => x.id)
  );
  const dangling = m.edges.filter((e) => !ids.has(e.from) || !ids.has(e.to));
  const cov = frs.length ? Math.round((observed / frs.length) * 100) : 0;

  // Graph completeness: tính bao phủ quan hệ — cốt lõi để model dùng được cho planning.
  const featureIds = new Set(m.features.map((f) => f.id));
  const moduleIds = new Set(m.modules.map((x) => x.id));
  const entityIds = new Set(m.entities.map((e) => e.id));
  const featuresWithActor = new Set(
    m.edges.filter((e) => e.rel === "USES" && featureIds.has(e.to)).map((e) => e.to)
  );
  const featuresWithModule = new Set(
    m.edges
      .filter((e) => e.rel === "DEPENDS_ON" && featureIds.has(e.from) && moduleIds.has(e.to))
      .map((e) => e.from)
  );
  const entitiesWithManager = new Set(
    m.edges
      .filter((e) => e.rel === "MANAGES" && moduleIds.has(e.from) && entityIds.has(e.to))
      .map((e) => e.to)
  );
  const featuresNoActorList = m.features.filter((f) => !featuresWithActor.has(f.id));
  const featuresNoModuleList = m.features.filter((f) => !featuresWithModule.has(f.id));
  const entitiesNoManagerList = m.entities.filter((e) => !entitiesWithManager.has(e.id));

  const pass =
    cov >= THRESHOLD.cov &&
    ungroundedFrs.length <= THRESHOLD.ungrounded &&
    dangling.length <= THRESHOLD.danglingEdges &&
    featuresNoActorList.length <= THRESHOLD.featuresNoActor &&
    featuresNoModuleList.length <= THRESHOLD.featuresNoModule &&
    entitiesNoManagerList.length <= THRESHOLD.entitiesNoManager;

  const fb: string[] = [];
  if (cov < THRESHOLD.cov)
    fb.push(
      `Coverage Observed mới ${cov}% (<${THRESHOLD.cov}%). Bổ sung evidence Observed (trích nguyên văn từ trang) cho các FR đang chỉ có Inferred.`
    );
  if (ungroundedFrs.length > 0)
    fb.push(
      `Các FR thiếu HẲN evidence — phải thêm: ${ungroundedFrs
        .map((f) => f.id)
        .join(", ")}.`
    );
  if (dangling.length > 0)
    fb.push(
      `Các edge trỏ tới id KHÔNG tồn tại — sửa hoặc bỏ: ${dangling
        .map((e) => `${e.from}->${e.to}`)
        .join(", ")}.`
    );
  if (featuresNoActorList.length > 0)
    fb.push(
      `Feature CHƯA có actor nào dùng (thiếu edge USES actor->feature) — thêm cho: ${featuresNoActorList
        .map((f) => f.id)
        .join(", ")}.`
    );
  if (featuresNoModuleList.length > 0)
    fb.push(
      `Feature CHƯA phụ thuộc module nào (thiếu edge DEPENDS_ON feature->module) — thêm cho: ${featuresNoModuleList
        .map((f) => f.id)
        .join(", ")}.`
    );
  if (entitiesNoManagerList.length > 0)
    fb.push(
      `Entity CHƯA có module quản lý (thiếu edge MANAGES module->entity) — thêm cho: ${entitiesNoManagerList
        .map((e) => e.id)
        .join(", ")}.`
    );

  return {
    pass,
    cov,
    ungrounded: ungroundedFrs.length,
    danglingEdges: dangling.length,
    featuresNoActor: featuresNoActorList.length,
    featuresNoModule: featuresNoModuleList.length,
    entitiesNoManager: entitiesNoManagerList.length,
    feedback: fb.join("\n"),
  };
}

export function critic(m: SystemModel) {
  const v = evaluate(m);
  const frs = m.requirements.functional;
  const ungrounded = frs.filter((f) => !f.evidence || f.evidence.length === 0);
  const observed = frs.filter((f) =>
    f.evidence?.some((e) => e.kind === "observed")
  ).length;
  const ids = new Set(
    [
      ...m.actors,
      ...m.features,
      ...m.modules,
      ...m.entities,
      ...(m.externalSystems ?? []),
    ].map((x) => x.id)
  );
  const danglingEdges = m.edges.filter(
    (e) => !ids.has(e.from) || !ids.has(e.to)
  );

  const report = `# Validation Report

- Verdict: ${v.pass ? "✅ PASS" : "❌ FAIL"}
- Tổng FR: ${frs.length}
- FR có bằng chứng Observed: ${observed} (${v.cov}% coverage)
- FR suy luận (Inferred): ${frs.length - observed}
- FR thiếu bằng chứng (ungrounded): ${ungrounded.length}
${ungrounded.map((f) => `  - ⚠️ ${f.id}: ${f.statement}`).join("\n")}
- Edge trỏ tới node không tồn tại: ${danglingEdges.length}
${danglingEdges.map((e) => `  - ⚠️ ${e.from} -> ${e.to}`).join("\n")}

## Graph Completeness (cho Planning)
- Feature thiếu actor (USES): ${v.featuresNoActor}
- Feature thiếu module (DEPENDS_ON): ${v.featuresNoModule}
- Entity thiếu module quản lý (MANAGES): ${v.entitiesNoManager}
`;
  mkdirSync(CONFIG.paths.out, { recursive: true });
  writeFileSync(join(CONFIG.paths.out, "validation-report.md"), report);
  console.log("  ✓ validation-report.md");
  return {
    cov: v.cov,
    ungrounded: v.ungrounded,
    danglingEdges: v.danglingEdges,
    featuresNoActor: v.featuresNoActor,
    featuresNoModule: v.featuresNoModule,
    entitiesNoManager: v.entitiesNoManager,
    pass: v.pass,
  };
}
