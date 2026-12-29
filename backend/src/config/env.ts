import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(16).default("dev-only-access-secret-change-me"),
  JWT_REFRESH_SECRET: z.string().min(16).default("dev-only-refresh-secret-change-me"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (
  parsed.data.NODE_ENV === "production" &&
  (parsed.data.JWT_ACCESS_SECRET.includes("replace-with") ||
    parsed.data.JWT_ACCESS_SECRET.includes("dev-only") ||
    parsed.data.JWT_REFRESH_SECRET.includes("replace-with") ||
    parsed.data.JWT_REFRESH_SECRET.includes("dev-only"))
) {
  console.error("Refusing to start in production with placeholder JWT secrets.");
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
  corsOrigins: parsed.data.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
