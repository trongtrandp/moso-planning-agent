import { z } from "zod";
import { Evidence } from "./evidence.js";

const Ev = z.array(Evidence);

export const SystemModel = z.object({
  meta: z.object({
    target: z.string(),
    generatedAt: z.string(),
    pagesCrawled: z.number(),
  }),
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
  modules: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      visibility: z.enum(["observed", "inferred"]),
      evidence: Ev,
    })
  ),
  entities: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      fields: z.array(z.string()),
      evidence: Ev,
    })
  ),
  externalSystems: z
    .array(z.object({ id: z.string(), name: z.string(), evidence: Ev }))
    .default([]),
  requirements: z.object({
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
  }),
  edges: z.array(
    z.object({
      from: z.string(),
      rel: z.enum([
        "USES",
        "DEPENDS_ON",
        "MANAGES",
        "RELATES_TO",
        "INTEGRATES",
      ]),
      to: z.string(),
      evidence: Ev,
    })
  ),
});
export type SystemModel = z.infer<typeof SystemModel>;
