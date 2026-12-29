import "dotenv/config";
import { z } from "zod";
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

const CONFIRMED_BANDS = [
  {
    letterGrade: "A+",
    gradePoint: 5.0,
    minPercentage: 80,
    maxPercentage: 100,
    isPassing: true,
    displayOrder: 1,
  },
  {
    letterGrade: "A",
    gradePoint: 4.0,
    minPercentage: 70,
    maxPercentage: 79.99,
    isPassing: true,
    displayOrder: 2,
  },
  {
    letterGrade: "A-",
    gradePoint: 3.5,
    minPercentage: 60,
    maxPercentage: 69.99,
    isPassing: true,
    displayOrder: 3,
  },
  {
    letterGrade: "B",
    gradePoint: 3.0,
    minPercentage: 50,
    maxPercentage: 59.99,
    isPassing: true,
    displayOrder: 4,
  },
  {
    letterGrade: "C",
    gradePoint: 2.0,
    minPercentage: 40,
    maxPercentage: 49.99,
    isPassing: true,
    displayOrder: 5,
  },
  {
    letterGrade: "F",
    gradePoint: 0.0,
    minPercentage: 0,
    maxPercentage: 39.99,
    isPassing: false,
    displayOrder: 6,
  },
];

const seedEnvSchema = z.object({
  DATABASE_URL: z.string().trim().min(1, "DATABASE_URL is required"),
  SEED_ADMIN_EMAIL: z
    .string()
    .trim()
    .email("SEED_ADMIN_EMAIL must be a valid email address")
    .transform((value) => value.toLowerCase()),
  SEED_ADMIN_PASSWORD: z
    .string()
    .min(10, "SEED_ADMIN_PASSWORD must be at least 10 characters long"),
});

function validateEnv() {
  const parsed = seedEnvSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL,
    SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD,
  });

  if (!parsed.success) {
    console.error("Production seed aborted — invalid or missing environment variables:");
    const errors = parsed.error.flatten().fieldErrors;
    for (const [key, messages] of Object.entries(errors)) {
      if (messages && messages.length > 0) {
        console.error(`  - ${key}: ${messages.join(", ")}`);
      }
    }
    process.exit(1);
  }

  return parsed.data;
}

async function main() {
  // Validate credentials and hash password BEFORE starting the database transaction
  const { SEED_ADMIN_EMAIL: adminEmail, SEED_ADMIN_PASSWORD: adminPassword } = validateEnv();
  const passwordHash = await hashPassword(adminPassword);
  const prisma = getPrisma();

  const summary = await prisma.$transaction(async (tx) => {
    // 1. Roles (ADMIN and TEACHER)
    const adminRole = await tx.role.upsert({
      where: { code: "ADMIN" },
      update: {},
      create: {
        code: "ADMIN",
        name: "Administrator",
        description: "School-wide administrator account",
      },
    });

    await tx.role.upsert({
      where: { code: "TEACHER" },
      update: {},
      create: {
        code: "TEACHER",
        name: "Teacher",
        description: "Teacher account with class and/or subject assignments",
      },
    });

    // 2. School Classes (Play, Nursery, Class 1–10; no sections)
    for (const cls of DEFAULT_CLASSES) {
      await tx.schoolClass.upsert({
        where: { code: cls.code },
        update: {},
        create: cls,
      });
    }

    // 3. Academic Year 2027 — ensure ONLY 2027 is active without changing other fields
    await tx.academicYear.updateMany({
      where: { year: { not: 2027 }, isActive: true },
      data: { isActive: false },
    });

    await tx.academicYear.upsert({
      where: { year: 2027 },
      update: { isActive: true },
      create: {
        year: 2027,
        name: "2027",
        startDate: new Date("2027-01-01T00:00:00.000Z"),
        endDate: new Date("2027-12-31T00:00:00.000Z"),
        isActive: true,
      },
    });

    // 4. Confirmed Grading Policy and 6 Grade Bands (never overwrites existing records)
    const confirmedPolicy = await tx.gradingPolicy.upsert({
      where: { name: "School Grading Policy (Confirmed)" },
      update: {},
      create: {
        name: "School Grading Policy (Confirmed)",
        description: "Confirmed grading scale: 80+ A+, 70+ A, 60+ A-, 50+ B, 40+ C, <40 F",
        isConfirmed: true,
        isActive: true,
        roundingMode: "HALF_UP_2DP",
        failGpaPolicy: "KEEP_GPA_MARK_FAIL",
      },
    });

    for (const band of CONFIRMED_BANDS) {
      await tx.gradeBand.upsert({
        where: {
          gradingPolicyId_letterGrade: {
            gradingPolicyId: confirmedPolicy.id,
            letterGrade: band.letterGrade,
          },
        },
        update: {},
        create: {
          gradingPolicyId: confirmedPolicy.id,
          ...band,
        },
      });
    }

    // 5. Single Production Admin Account (never overwrites existing user or password)
    let adminUser = await tx.user.findUnique({
      where: { email: adminEmail },
    });

    let adminCreated = false;
    if (!adminUser) {
      const existingUsername = await tx.user.findUnique({
        where: { username: "admin" },
        select: { id: true },
      });

      adminUser = await tx.user.create({
        data: {
          email: adminEmail,
          username: existingUsername ? null : "admin",
          passwordHash,
          status: "ACTIVE",
        },
      });
      adminCreated = true;
    }

    await tx.userRole.upsert({
      where: {
        userId_roleId: {
          userId: adminUser.id,
          roleId: adminRole.id,
        },
      },
      update: {},
      create: {
        userId: adminUser.id,
        roleId: adminRole.id,
      },
    });

    return {
      policyName: confirmedPolicy.name,
      adminCreated,
    };
  }, {
    // Allow extra time for remote/pooled Neon cold-starts and sequential seed queries
    maxWait: 15_000,
    timeout: 60_000,
  });

  console.log("Production seed completed (transaction committed):");
  console.log("  - Roles: ADMIN, TEACHER");
  console.log(`  - Classes: ${DEFAULT_CLASSES.length} (Play, Nursery, Class 1–10)`);
  console.log("  - Academic Year: 2027 (2027-01-01 to 2027-12-31, ONLY 2027 is active)");
  console.log(`  - Grading Policy: ${summary.policyName} (${CONFIRMED_BANDS.length} bands)`);
  console.log(
    `  - Admin User: ${adminEmail} (${summary.adminCreated ? "created" : "already exists, left unchanged"})`
  );
  console.log("  - Demo teacher / sample students / exams: NOT created");
}

main()
  .catch((err) => {
    console.error("Production seed failed (transaction rolled back):", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
