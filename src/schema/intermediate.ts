import { z } from "zod";
import { Evidence } from "./evidence.js";

const Ev = z.array(Evidence);

// Output của Analyst
export const Observations = z.object({
  actors: z.array(
    z.object({ id: z.string(), name: z.string(), evidence: Ev })
  ),
  features: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      actors: z.array(z.string()),
      evidence: Ev,
    })
  ),
});
export type Observations = z.infer<typeof Observations>;

// Output của PM
export const Requirements = z.object({
  functional: z.array(
    z.object({
      id: z.string(),
      statement: z.string(),
      feature: z.string(),
      actors: z.array(z.string()),
      priority: z.enum(["must", "should", "could"]),
      evidence: Ev,
    })
  ),
  nonFunctional: z.array(
    z.object({
      id: z.string(),
      category: z.string(),
      statement: z.string(),
      evidence: Ev,
    })
  ),
});
export type Requirements = z.infer<typeof Requirements>;
