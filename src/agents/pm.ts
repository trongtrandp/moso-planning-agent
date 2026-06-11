import { readFileSync } from "node:fs";
import { runAgent } from "./runAgent.js";
import { Requirements } from "../schema/intermediate.js";
import type { Observations } from "../schema/intermediate.js";

export async function pm(observations: Observations) {
  const sys = readFileSync("prompts/pm.md", "utf8");
  return runAgent("pm", sys, JSON.stringify(observations), Requirements);
}
