import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
  client: z.enum(["web", "mobile"]).default("web"),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional(),
  client: z.enum(["web", "mobile"]).default("web"),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
