import { z } from "zod";

export const attendanceStatusSchema = z.enum(["PRESENT", "ABSENT"]);

export const submitAttendanceBatchSchema = z.object({
  schoolClassId: z.string().min(1),
  academicYearId: z.string().min(1),
  date: z.string().date("Date must be YYYY-MM-DD"),
  entries: z
    .array(
      z.object({
        enrollmentId: z.string().min(1),
        status: attendanceStatusSchema,
      })
    )
    .min(1, "At least one student attendance entry is required"),
});

export const updateAttendanceEntrySchema = z.object({
  status: attendanceStatusSchema,
  reason: z.string().trim().min(5).max(300).optional(),
});

export type SubmitAttendanceBatchInput = z.infer<typeof submitAttendanceBatchSchema>;
export type UpdateAttendanceEntryInput = z.infer<typeof updateAttendanceEntrySchema>;
