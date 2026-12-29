import "dotenv/config";
import { hashPassword } from "../src/lib/password.js";
import { disconnectPrisma, getPrisma } from "../src/lib/prisma.js";

const DEFAULT_CLASSES = [
  { name: "Play", code: "PLAY", displayOrder: 1 },
  { name: "Nursery", code: "NURSERY", displayOrder: 2 },
  { name: "Class 1", code: "CLASS_1", displayOrder: 3 },
  { name: "Class 2", code: "CLASS_2", displayOrder: 4 },
  { name: "Class 3", code: "CLASS_3", displayOrder: 5 },
  { name: "Class 4", code: "CLASS_4", displayOrder: 6 },
  { name: "Class 5", code: "CLASS_5", displayOrder: 7 },
  { name: "Class 6", code: "CLASS_6", displayOrder: 8 },
  { name: "Class 7", code: "CLASS_7", displayOrder: 9 },
  { name: "Class 8", code: "CLASS_8", displayOrder: 10 },
  { name: "Class 9", code: "CLASS_9", displayOrder: 11 },
  { name: "Class 10", code: "CLASS_10", displayOrder: 12 },
];

const SAMPLE_SUBJECTS = ["Bangla", "English", "Mathematics"];

const SAMPLE_STUDENTS = [
  { studentCode: "S-2026-001", fullName: "Amina Rahman", rollNumber: 1 },
  { studentCode: "S-2026-002", fullName: "Rafiq Islam", rollNumber: 2 },
  { studentCode: "S-2026-003", fullName: "Nusrat Jahan", rollNumber: 3 },
];

const EXAM_DEFS = [
  { type: "TUTORIAL_1" as const, name: "Tutorial 1", displayOrder: 1, maxMarksPerSubject: 25 },
  { type: "TUTORIAL_2" as const, name: "Tutorial 2", displayOrder: 2, maxMarksPerSubject: 25 },
  { type: "HALF_YEARLY" as const, name: "Half-Yearly", displayOrder: 3, maxMarksPerSubject: 100 },
  { type: "TUTORIAL_3" as const, name: "Tutorial 3", displayOrder: 4, maxMarksPerSubject: 25 },
  { type: "TUTORIAL_4" as const, name: "Tutorial 4", displayOrder: 5, maxMarksPerSubject: 25 },
  { type: "YEARLY" as const, name: "Yearly", displayOrder: 6, maxMarksPerSubject: 100 },
];

async function main() {
  const prisma = getPrisma();

  // 1. Seed Roles (ADMIN and TEACHER only)
  const adminRole = await prisma.role.upsert({
    where: { code: "ADMIN" },
    update: {},
    create: {
      code: "ADMIN",
      name: "Administrator",
      description: "School-wide administrator account",
    },
  });

  const teacherRole = await prisma.role.upsert({
    where: { code: "TEACHER" },
    update: {},
    create: {
      code: "TEACHER",
      name: "Teacher",
      description: "Teacher account with class and/or subject assignments",
    },
  });

  // 2. Seed School Classes (Play, Nursery, Class 1–10; no sections)
  for (const cls of DEFAULT_CLASSES) {
    await prisma.schoolClass.upsert({
      where: { code: cls.code },
      update: { name: cls.name, displayOrder: cls.displayOrder },
      create: cls,
    });
  }

  const class1 = await prisma.schoolClass.findUniqueOrThrow({
    where: { code: "CLASS_1" },
  });

  // 3. Seed current Academic Year (Jan–Dec 2026)
  const academicYear = await prisma.academicYear.upsert({
    where: { year: 2026 },
    update: {},
    create: {
      year: 2026,
      name: "2026",
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: new Date("2026-12-31T00:00:00.000Z"),
      isActive: true,
    },
  });

  // 4. Seed initial Admin account
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@school.local").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";
  const adminPasswordHash = await hashPassword(adminPassword);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      username: "admin",
      passwordHash: adminPasswordHash,
      status: "ACTIVE",
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: adminRole.id } },
    update: {},
    create: { userId: adminUser.id, roleId: adminRole.id },
  });

  // 5. Seed demo Teacher account with class-teacher & subject-teacher assignments
  const teacherEmail = (process.env.SEED_TEACHER_EMAIL ?? "teacher@school.local").toLowerCase();
  const teacherPassword = process.env.SEED_TEACHER_PASSWORD ?? "Teacher@12345";
  const teacherPasswordHash = await hashPassword(teacherPassword);

  const teacherUser = await prisma.user.upsert({
    where: { email: teacherEmail },
    update: {},
    create: {
      email: teacherEmail,
      username: "teacher",
      passwordHash: teacherPasswordHash,
      status: "ACTIVE",
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: teacherUser.id, roleId: teacherRole.id } },
    update: {},
    create: { userId: teacherUser.id, roleId: teacherRole.id },
  });

  const teacher = await prisma.teacher.upsert({
    where: { userId: teacherUser.id },
    update: {},
    create: {
      userId: teacherUser.id,
      fullName: "Demo Teacher",
      employeeCode: "T-001",
      designation: "Assistant Teacher",
    },
  });

  // Assign as Class Teacher for Class 1 (2026)
  await prisma.classTeacherAssignment.upsert({
    where: {
      teacherId_schoolClassId_academicYearId: {
        teacherId: teacher.id,
        schoolClassId: class1.id,
        academicYearId: academicYear.id,
      },
    },
    update: { isActive: true },
    create: {
      teacherId: teacher.id,
      schoolClassId: class1.id,
      academicYearId: academicYear.id,
      isActive: true,
    },
  });

  // 6. Seed sample subjects for Class 1 and assign to demo teacher
  const subjects = [];
  for (let i = 0; i < SAMPLE_SUBJECTS.length; i += 1) {
    const name = SAMPLE_SUBJECTS[i];
    const subject = await prisma.subject.upsert({
      where: { schoolClassId_name: { schoolClassId: class1.id, name } },
      update: { isActive: true },
      create: {
        schoolClassId: class1.id,
        name,
        displayOrder: i + 1,
        isActive: true,
      },
    });
    subjects.push(subject);

    await prisma.subjectTeacherAssignment.upsert({
      where: {
        teacherId_subjectId_academicYearId: {
          teacherId: teacher.id,
          subjectId: subject.id,
          academicYearId: academicYear.id,
        },
      },
      update: { isActive: true, schoolClassId: class1.id },
      create: {
        teacherId: teacher.id,
        schoolClassId: class1.id,
        subjectId: subject.id,
        academicYearId: academicYear.id,
        isActive: true,
      },
    });
  }

  // 7. Seed sample students enrolled in Class 1 (2026)
  for (const stu of SAMPLE_STUDENTS) {
    const student = await prisma.student.upsert({
      where: { studentCode: stu.studentCode },
      update: { fullName: stu.fullName },
      create: {
        studentCode: stu.studentCode,
        fullName: stu.fullName,
      },
    });

    await prisma.enrollment.upsert({
      where: {
        studentId_academicYearId: {
          studentId: student.id,
          academicYearId: academicYear.id,
        },
      },
      update: {},
      create: {
        studentId: student.id,
        schoolClassId: class1.id,
        academicYearId: academicYear.id,
        rollNumber: stu.rollNumber,
        status: "ACTIVE",
      },
    });
  }

  // 8. Initialize the 6 annual exams and Class 1 assessments
  for (const def of EXAM_DEFS) {
    const exam = await prisma.exam.upsert({
      where: { academicYearId_type: { academicYearId: academicYear.id, type: def.type } },
      update: { name: def.name, displayOrder: def.displayOrder, maxMarksPerSubject: def.maxMarksPerSubject },
      create: {
        academicYearId: academicYear.id,
        type: def.type,
        name: def.name,
        displayOrder: def.displayOrder,
        maxMarksPerSubject: def.maxMarksPerSubject,
      },
    });

    for (const subject of subjects) {
      await prisma.assessment.upsert({
        where: { examId_subjectId: { examId: exam.id, subjectId: subject.id } },
        update: {},
        create: {
          examId: exam.id,
          subjectId: subject.id,
          maxMarks: def.maxMarksPerSubject,
        },
      });
    }
  }

  // 9. Seed confirmed school grading policy
  const confirmedPolicy = await prisma.gradingPolicy.upsert({
    where: { name: "School Grading Policy (Confirmed)" },
    update: {
      isConfirmed: true,
      isActive: true,
      roundingMode: "HALF_UP_2DP",
      failGpaPolicy: "KEEP_GPA_MARK_FAIL",
    },
    create: {
      name: "School Grading Policy (Confirmed)",
      description: "Confirmed grading scale: 80+ A+, 70+ A, 60+ A-, 50+ B, 40+ C, <40 F",
      isConfirmed: true,
      isActive: true,
      roundingMode: "HALF_UP_2DP",
      failGpaPolicy: "KEEP_GPA_MARK_FAIL",
    },
  });

  const confirmedBands = [
    { letterGrade: "A+", gradePoint: 5.0, minPercentage: 80, maxPercentage: 100, isPassing: true, displayOrder: 1 },
    { letterGrade: "A", gradePoint: 4.0, minPercentage: 70, maxPercentage: 79.99, isPassing: true, displayOrder: 2 },
    { letterGrade: "A-", gradePoint: 3.5, minPercentage: 60, maxPercentage: 69.99, isPassing: true, displayOrder: 3 },
    { letterGrade: "B", gradePoint: 3.0, minPercentage: 50, maxPercentage: 59.99, isPassing: true, displayOrder: 4 },
    { letterGrade: "C", gradePoint: 2.0, minPercentage: 40, maxPercentage: 49.99, isPassing: true, displayOrder: 5 },
    { letterGrade: "F", gradePoint: 0.0, minPercentage: 0, maxPercentage: 39.99, isPassing: false, displayOrder: 6 },
  ];

  for (const band of confirmedBands) {
    await prisma.gradeBand.upsert({
      where: {
        gradingPolicyId_letterGrade: {
          gradingPolicyId: confirmedPolicy.id,
          letterGrade: band.letterGrade,
        },
      },
      update: band,
      create: {
        gradingPolicyId: confirmedPolicy.id,
        ...band,
      },
    });
  }

  console.log("Seed completed:");
  console.log("  - Roles: ADMIN, TEACHER");
  console.log(`  - Classes: ${DEFAULT_CLASSES.length} (Play, Nursery, Class 1–10)`);
  console.log("  - Academic Year: 2026 (Jan–Dec)");
  console.log(`  - Admin: ${adminEmail} / ${adminPassword}`);
  console.log(`  - Teacher: ${teacherEmail} / ${teacherPassword}`);
  console.log("  - Class 1 subjects, 3 enrolled students, and 6 annual exams ready.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
