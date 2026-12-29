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

  await prisma.role.upsert({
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
      update: {
        name: cls.name,
        displayOrder: cls.displayOrder,
      },
      create: cls,
    });
  }

  // 3. Seed current Academic Year (Jan–Dec 2026) if missing
  await prisma.academicYear.upsert({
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

  // 4. Seed initial Admin account (configurable via env)
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@school.local").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";
  const passwordHash = await hashPassword(adminPassword);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      username: "admin",
      passwordHash,
      status: "ACTIVE",
    },
  });

  await prisma.userRole.upsert({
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

  console.log("Seed completed:");
  console.log("  - Roles: ADMIN, TEACHER");
  console.log(`  - Classes: ${DEFAULT_CLASSES.length} (Play, Nursery, Class 1–10)`);
  console.log("  - Academic Year: 2026 (Jan–Dec)");
  console.log(`  - Admin User: ${adminEmail}`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
