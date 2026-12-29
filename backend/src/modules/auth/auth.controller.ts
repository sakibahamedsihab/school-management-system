import type { CookieOptions, RequestHandler, Response } from "express";
import { env } from "../../config/env.js";
import { AppError } from "../../lib/errors.js";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "../../middleware/auth.js";
import type { LoginInput, LogoutInput, RefreshInput } from "./auth.schema.js";
import { getCurrentUser, loginUser, logoutSession, refreshSession } from "./auth.service.js";

function getCookieBaseOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction,
    // Cross-origin Vercel frontend <-> separate Node backend requires SameSite=None over HTTPS
    sameSite: env.isProduction ? "none" : "lax",
    path: "/",
  };
}

function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  refreshExpiresAt: Date
) {
  const base = getCookieBaseOptions();

  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
    ...base,
    maxAge: 15 * 60 * 1000,
  });

  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
    ...base,
    expires: refreshExpiresAt,
    path: "/api/v1/auth",
  });
}

function clearAuthCookies(res: Response) {
  const base = getCookieBaseOptions();
  res.clearCookie(ACCESS_TOKEN_COOKIE, { ...base, path: "/" });
  res.clearCookie(REFRESH_TOKEN_COOKIE, { ...base, path: "/api/v1/auth" });
}

export const loginController: RequestHandler = async (req, res) => {
  const { email, password, client } = req.body as LoginInput;

  const session = await loginUser(email, password, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });

  if (client === "web") {
    setAuthCookies(res, session.accessToken, session.refreshToken, session.refreshTokenExpiresAt);
    res.status(200).json({
      success: true,
      data: { user: session.user },
    });
    return;
  }

  // Mobile client (future React Native + Expo Android app using secure storage)
  res.status(200).json({
    success: true,
    data: {
      user: session.user,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      refreshTokenExpiresAt: session.refreshTokenExpiresAt.toISOString(),
    },
  });
};

export const refreshController: RequestHandler = async (req, res) => {
  const { refreshToken: bodyToken, client } = req.body as RefreshInput;
  const cookieToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
  const rawToken =
    typeof cookieToken === "string" && cookieToken.length > 0 ? cookieToken : bodyToken;

  if (!rawToken) {
    throw new AppError(401, "MISSING_REFRESH_TOKEN", "Refresh token is required");
  }

  const session = await refreshSession(rawToken, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });

  if (client === "web") {
    setAuthCookies(res, session.accessToken, session.refreshToken, session.refreshTokenExpiresAt);
    res.status(200).json({
      success: true,
      data: { user: session.user },
    });
    return;
  }

  res.status(200).json({
    success: true,
    data: {
      user: session.user,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      refreshTokenExpiresAt: session.refreshTokenExpiresAt.toISOString(),
    },
  });
};

export const logoutController: RequestHandler = async (req, res) => {
  const { refreshToken: bodyToken } = (req.body ?? {}) as LogoutInput;
  const cookieToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
  const rawToken =
    typeof cookieToken === "string" && cookieToken.length > 0 ? cookieToken : bodyToken;

  await logoutSession(rawToken);
  clearAuthCookies(res);

  res.status(200).json({
    success: true,
    data: { loggedOut: true },
  });
};

export const meController: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  const user = await getCurrentUser(req.auth.userId);
  res.status(200).json({
    success: true,
    data: { user },
  });
};
