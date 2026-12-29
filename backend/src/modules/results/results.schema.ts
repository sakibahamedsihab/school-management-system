import { z } from "zod";

export const publishResultSchema = z.object({
  enrollmentId: z.string().min(1),
  gradingPolicyId: z.string().min(1).optional(),
  allowIncomplete: z.boolean().default(false),
});

export const recalculateMeritSchema = z.object({
  schoolClassId: z.string().min(1),
  academicYearId: z.string().min(1),
});

export type PublishResultInput = z.infer<typeof publishResultSchema>;
export type RecalculateMeritInput = z.infer<typeof recalculateMeritSchema>;
