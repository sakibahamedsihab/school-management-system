import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import {
  loginController,
  logoutController,
  meController,
  refreshController,
} from "./auth.controller.js";
import { loginSchema, logoutSchema, refreshSchema } from "./auth.schema.js";

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Too many login attempts. Please try again later.",
    },
  },
});

export const authRouter = Router();

authRouter.post("/login", loginLimiter, validateBody(loginSchema), loginController);
authRouter.post("/refresh", validateBody(refreshSchema), refreshController);
authRouter.post("/logout", validateBody(logoutSchema), logoutController);
authRouter.get("/me", requireAuth, meController);
