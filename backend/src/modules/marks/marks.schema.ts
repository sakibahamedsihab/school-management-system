import { z } from "zod";

export const saveMarksBatchSchema = z.object({
  entries: z
    .array(
      z.object({
        enrollmentId: z.string().min(1),
        // null represents missing/unentered marks — distinct from genuine 0
        obtainedMarks: z.number().finite().min(0).nullable(),
      })
    )
    .min(1, "At least one mark entry is required"),
});

export const adminOverrideMarkSchema = z.object({
  obtainedMarks: z.number().finite().min(0).nullable(),
  reason: z.string().trim().min(5, "Audit reason must be at least 5 characters").max(300),
});

export type SaveMarksBatchInput = z.infer<typeof saveMarksBatchSchema>;
export type AdminOverrideMarkInput = z.infer<typeof adminOverrideMarkSchema>;
