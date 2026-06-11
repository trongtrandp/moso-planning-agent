import { readFileSync } from "node:fs";
import { runAgent } from "./runAgent.js";
import { SystemModel } from "../schema/systemModel.js";
import type { Observations, Requirements } from "../schema/intermediate.js";

export async function architect(
  observations: Observations,
  requirements: Requirements,
  feedback?: string
) {
  const sys = readFileSync("prompts/architect.md", "utf8");
  const base = JSON.stringify({ observations, requirements });
  // Vòng đầu (không feedback): cache + temp 0 (ổn định). Vòng retry: bypass cache + chèn feedback + temp>0 để sinh biến thể.
  const user = feedback
    ? `${base}\n\n--- PHẢN HỒI TỪ CRITIC (vòng trước CHƯA ĐẠT, sửa đúng các điểm sau, GIỮ nguyên phần đã đúng) ---\n${feedback}`
    : base;
  return runAgent<SystemModel>(
    "architect",
    sys,
    user,
    SystemModel,
    /* bypassCache */ !!feedback,
    /* temperature */ feedback ? 0.5 : 0
  );
}
