import { z } from "zod";

export const assignClassTeacherSchema = z.object({
  teacherId: z.string().min(1),
  schoolClassId: z.string().min(1),
  academicYearId: z.string().min(1),
  isActive: z.boolean().default(true),
});

export const assignSubjectTeacherSchema = z.object({
  teacherId: z.string().min(1),
  schoolClassId: z.string().min(1),
  subjectId: z.string().min(1),
  academicYearId: z.string().min(1),
  isActive: z.boolean().default(true),
});

export const updateAssignmentStatusSchema = z.object({
  isActive: z.boolean(),
});

export type AssignClassTeacherInput = z.infer<typeof assignClassTeacherSchema>;
export type AssignSubjectTeacherInput = z.infer<typeof assignSubjectTeacherSchema>;
