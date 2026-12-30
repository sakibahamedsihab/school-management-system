import { z } from "zod";

export const createStudentSchema = z.object({
  studentCode: z.string().trim().min(1, "Student ID is required").max(40),
  fullName: z.string().trim().min(2, "Student name must be at least 2 characters").max(120),
  schoolClassId: z.string().trim().min(1, "Class selection is required"),
  academicYearId: z.string().trim().min(1).optional(),
  rollNumber: z.coerce.number().int().positive().optional(),
  dateOfBirth: z.string().date().optional(),
  gender: z.string().trim().max(30).optional(),
  guardianName: z.string().trim().max(120).optional(),
  guardianPhone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(255).optional(),
  admissionDate: z.string().date().optional(),
});

export const updateStudentSchema = z.object({
  studentCode: z.string().trim().min(1, "Student ID is required").max(40).optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  dateOfBirth: z.string().date().nullable().optional(),
  gender: z.string().trim().max(30).nullable().optional(),
  guardianName: z.string().trim().max(120).nullable().optional(),
  guardianPhone: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(255).nullable().optional(),
  admissionDate: z.string().date().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const createEnrollmentSchema = z.object({
  studentId: z.string().min(1),
  schoolClassId: z.string().min(1),
  academicYearId: z.string().min(1),
  rollNumber: z.coerce.number().int().positive().optional(),
});

export const promoteStudentSchema = z.object({
  fromEnrollmentId: z.string().min(1),
  toSchoolClassId: z.string().min(1).optional(),
  toAcademicYearId: z.string().min(1),
  newRollNumber: z.coerce.number().int().positive().optional(),
  action: z.enum(["PROMOTE", "RETAIN", "GRADUATE"]).optional(),
}).superRefine((input, context) => {
  if (input.action === "GRADUATE" && input.toSchoolClassId) {
    context.addIssue({
      code: "custom",
      path: ["toSchoolClassId"],
      message: "Graduation does not create a target class enrollment",
    });
  } else if (input.action !== "GRADUATE" && !input.toSchoolClassId) {
    context.addIssue({
      code: "custom",
      path: ["toSchoolClassId"],
      message: "A target class is required for promotion or retention",
    });
  }
});

export const promotionPreviewQuerySchema = z.object({
  fromAcademicYearId: z.string().min(1),
  toAcademicYearId: z.string().min(1),
});

export const deleteStudentSchema = z.object({
  adminPassword: z.string().min(1, "Admin password is required"),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type CreateEnrollmentInput = z.infer<typeof createEnrollmentSchema>;
export type PromoteStudentInput = z.infer<typeof promoteStudentSchema>;
export type PromotionPreviewQuery = z.infer<typeof promotionPreviewQuerySchema>;
export type DeleteStudentInput = z.infer<typeof deleteStudentSchema>;
