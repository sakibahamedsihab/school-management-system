import { z } from "zod";

export const markEntrySchema = z.object({
  enrollmentId: z.string().min(1),
  // null represents missing/unentered marks — distinct from genuine 0
  obtainedMarks: z.number().finite().min(0).nullable(),
});

export const saveMarksBatchSchema = z.object({
  entries: z.array(markEntrySchema).min(1, "At least one mark entry is required"),
});

export const submitMarksSchema = z.object({
  // Optional entries saved atomically before locking so unsaved edits are never lost
  entries: z.array(markEntrySchema).optional(),
  allowMissing: z.boolean().default(true),
});

export const adminOverrideMarkSchema = z.object({
  obtainedMarks: z.number().finite().min(0).nullable(),
  reason: z.string().trim().min(5, "Audit reason must be at least 5 characters").max(300),
});

export const adminUnlockAssessmentSchema = z.object({
  reason: z.string().trim().min(5, "Audit reason must be at least 5 characters").max(300),
});

export type MarkEntryInput = z.infer<typeof markEntrySchema>;
export type SaveMarksBatchInput = z.infer<typeof saveMarksBatchSchema>;
export type SubmitMarksInput = z.infer<typeof submitMarksSchema>;
export type AdminOverrideMarkInput = z.infer<typeof adminOverrideMarkSchema>;
export type AdminUnlockAssessmentInput = z.infer<typeof adminUnlockAssessmentSchema>;
