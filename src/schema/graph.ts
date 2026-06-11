import { z } from "zod";

export const KnowledgeGraph = z.object({
  nodes: z.array(
    z.object({
      id: z.string(),
      type: z.enum([
        "Actor",
        "Feature",
        "Module",
        "DataEntity",
        "NFR",
        "ExternalSystem",
      ]),
      label: z.string(),
      confidence: z.number(),
      inferred: z.boolean().optional(),
    })
  ),
  edges: z.array(
    z.object({ source: z.string(), target: z.string(), rel: z.string() })
  ),
});
export type KnowledgeGraph = z.infer<typeof KnowledgeGraph>;
