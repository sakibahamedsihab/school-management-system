import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPassword } from "../../lib/password.js";
import type { AuthContext } from "../../middleware/auth.js";
import { activateAcademicYear } from "./academic.service.js";

const adminAuth: AuthContext = { userId: "admin-1", email: "admin@example.test", roles: ["ADMIN"], teacherId: null };

describe("current academic year activation", () => {
  it("verifies the admin password and atomically activates only the selected year", async () => {
    const passwordHash = await hashPassword("correct-password");
    const rows = new Map([
      ["year-2026", { id: "year-2026", year: 2026, name: "2026", isActive: true }],
      ["year-2027", { id: "year-2027", year: 2027, name: "2027", isActive: false }],
    ]);
    let isolationLevel = "";
    const tx = {
      academicYear: {
        findUnique: async ({ where }: { where: { id: string } }) => rows.get(where.id) ?? null,
        updateMany: async ({ data }: { data: { isActive: boolean } }) => {
          for (const [id, year] of rows) rows.set(id, { ...year, isActive: data.isActive });
          return { count: 1 };
        },
        update: async ({ where, data }: { where: { id: string }; data: { isActive: boolean } }) => {
          const year = rows.get(where.id);
          if (!year) throw new Error("missing year");
          const updated = { ...year, ...data };
          rows.set(where.id, updated);
          return updated;
        },
      },
    };
    const prisma = {
      user: { findUnique: async () => ({ id: "admin-1", passwordHash, status: "ACTIVE" }) },
      $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>, options: { isolationLevel: string }) => {
        isolationLevel = options.isolationLevel;
        return callback(tx);
      },
    };

    const activated = await activateAcademicYear(adminAuth, "year-2027", { adminPassword: "correct-password" }, prisma as never);
    assert.equal((activated as { id: string }).id, "year-2027");
    assert.equal(rows.get("year-2026")?.isActive, false);
    assert.equal(rows.get("year-2027")?.isActive, true);
    assert.equal([...rows.values()].filter((year) => year.isActive).length, 1);
    assert.equal(isolationLevel, "Serializable");
  });

  it("rejects a wrong password without changing the active year", async () => {
    const passwordHash = await hashPassword("correct-password");
    let transactionStarted = false;
    const prisma = {
      user: { findUnique: async () => ({ id: "admin-1", passwordHash, status: "ACTIVE" }) },
      $transaction: async () => { transactionStarted = true; throw new Error("must not start"); },
    };
    await assert.rejects(
      () => activateAcademicYear(adminAuth, "year-2027", { adminPassword: "wrong-password" }, prisma as never),
      (error: unknown) => error instanceof Error && "code" in error && error.code === "INVALID_ADMIN_PASSWORD"
    );
    assert.equal(transactionStarted, false);
  });

  it("blocks non-admin users before looking up a password", async () => {
    let userLookup = false;
    const prisma = {
      user: { findUnique: async () => { userLookup = true; return null; } },
      $transaction: async () => assert.fail("non-admin must not start a transaction"),
    };
    await assert.rejects(
      () => activateAcademicYear({ ...adminAuth, roles: ["TEACHER"] }, "year-2027", { adminPassword: "anything" }, prisma as never),
      (error: unknown) => error instanceof Error && "code" in error && error.code === "FORBIDDEN"
    );
    assert.equal(userLookup, false);
  });
});
