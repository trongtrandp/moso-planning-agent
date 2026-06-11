import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CONFIG } from "../config.js";
import type { SystemModel } from "../schema/systemModel.js";

// Ngưỡng pass: coverage ≥ 80%, không có FR thiếu bằng chứng, không có dangling edge.
const THRESHOLD = { cov: 80, ungrounded: 0, danglingEdges: 0 } as const;

export type Verdict = {
  pass: boolean;
  cov: number;
  ungrounded: number;
  danglingEdges: number;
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

  const pass =
    cov >= THRESHOLD.cov &&
    ungroundedFrs.length <= THRESHOLD.ungrounded &&
    dangling.length <= THRESHOLD.danglingEdges;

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

  return {
    pass,
    cov,
    ungrounded: ungroundedFrs.length,
    danglingEdges: dangling.length,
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
`;
  mkdirSync(CONFIG.paths.out, { recursive: true });
  writeFileSync(join(CONFIG.paths.out, "validation-report.md"), report);
  console.log("  ✓ validation-report.md");
  return { cov: v.cov, ungrounded: v.ungrounded, danglingEdges: v.danglingEdges };
}
