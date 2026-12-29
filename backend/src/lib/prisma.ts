import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

let pool: Pool | null = null;
let prismaClient: PrismaClient | null = null;

export function getPrisma(): PrismaClient {
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (!prismaClient) {
    pool = new Pool({ connectionString: env.DATABASE_URL });
    const adapter = new PrismaPg(pool);
    prismaClient = new PrismaClient({ adapter });
  }

  return prismaClient;
}

export async function checkDatabaseHealth(): Promise<"connected" | "not_configured" | "error"> {
  if (!env.DATABASE_URL) {
    return "not_configured";
  }

  try {
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;
    return "connected";
  } catch {
    return "error";
  }
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaClient) {
    await prismaClient.$disconnect();
    prismaClient = null;
  }
  if (pool) {
    await pool.end();
    pool = null;
  }
}
