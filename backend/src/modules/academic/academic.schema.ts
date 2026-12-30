import { z } from "zod";

export const createAcademicYearSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  name: z.string().trim().min(2).max(50).optional(),
  isActive: z.boolean().default(false),
});

export const updateAcademicYearSchema = z.object({
  name: z.string().trim().min(2).max(50).optional(),
  isActive: z.boolean().optional(),
  isClosed: z.boolean().optional(),
});

export const activateAcademicYearSchema = z.object({
  adminPassword: z.string().min(1, "Admin password is required"),
});

export const createClassSchema = z.object({
  name: z.string().trim().min(1).max(60),
  code: z
    .string()
    .trim()
    .min(1)
    .max(30)
    .transform((v) => v.toUpperCase()),
  displayOrder: z.coerce.number().int().min(1).max(100),
  isActive: z.boolean().default(true),
});

export const updateClassSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  displayOrder: z.coerce.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
});

export const createSubjectSchema = z.object({
  schoolClassId: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  code: z.string().trim().min(1).max(30).optional(),
  displayOrder: z.coerce.number().int().min(0).max(100).default(0),
  isActive: z.boolean().default(true),
});

export const updateSubjectSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  code: z.string().trim().min(1).max(30).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).max(100).optional(),
  isActive: z.boolean().optional(),
});

export type CreateAcademicYearInput = z.infer<typeof createAcademicYearSchema>;
export type UpdateAcademicYearInput = z.infer<typeof updateAcademicYearSchema>;
export type ActivateAcademicYearInput = z.infer<typeof activateAcademicYearSchema>;
export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;
