import { z } from "zod";

export const initializeExamsSchema = z.object({
  academicYearId: z.string().min(1),
  schoolClassId: z.string().min(1).optional(),
});

export type InitializeExamsInput = z.infer<typeof initializeExamsSchema>;
