import { z } from "zod";

export const publishResultSchema = z.object({
  enrollmentId: z.string().min(1),
  gradingPolicyId: z.string().min(1).optional(),
  allowIncomplete: z.boolean().default(false),
});

export type PublishResultInput = z.infer<typeof publishResultSchema>;
