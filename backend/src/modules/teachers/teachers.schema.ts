import { z } from "zod";

export const createTeacherSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  fullName: z.string().trim().min(2).max(120),
  employeeCode: z.string().trim().min(1).max(40).optional(),
  phone: z.string().trim().min(5).max(30).optional(),
  designation: z.string().trim().max(80).optional(),
  joiningDate: z.string().date().optional(),
  // Optional: assign as class teacher for one or more classes right at creation time
  academicYearId: z.string().min(1).optional(),
  classTeacherClassIds: z.array(z.string().min(1)).optional(),
});

export const updateTeacherSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  employeeCode: z.string().trim().min(1).max(40).nullable().optional(),
  phone: z.string().trim().min(5).max(30).nullable().optional(),
  designation: z.string().trim().max(80).nullable().optional(),
  joiningDate: z.string().date().nullable().optional(),
  isActive: z.boolean().optional(),
});

export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;
export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>;
