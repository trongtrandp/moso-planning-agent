import { z } from "zod";

// Evidence dạng nới lỏng: LLM đôi khi trộn field giữa observed/inferred,
// nên dùng một object với field optional thay vì discriminatedUnion cứng.
export const Evidence = z.object({
  kind: z.enum(["observed", "inferred"]),
  url: z.string().optional(),
  snippet: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  reasoning: z.string().optional(),
  signals: z.array(z.string()).optional(),
});
export type Evidence = z.infer<typeof Evidence>;
