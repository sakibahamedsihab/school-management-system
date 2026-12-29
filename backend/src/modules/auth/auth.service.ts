import { AppError } from "../../lib/errors.js";
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../lib/jwt.js";
import { verifyPassword } from "../../lib/password.js";
import { getPrisma } from "../../lib/prisma.js";
import type { RoleCode } from "../../generated/prisma/enums.js";

interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface AuthUserDto {
  id: string;
  email: string;
  username: string | null;
  roles: RoleCode[];
  teacher: {
    id: string;
    fullName: string;
    employeeCode: string | null;
    designation: string | null;
  } | null;
}

interface AuthSessionResult {
  user: AuthUserDto;
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

function mapUserToDto(user: {
  id: string;
  email: string;
  username: string | null;
  roles: { role: { code: RoleCode } }[];
  teacher: {
    id: string;
    fullName: string;
    employeeCode: string | null;
    designation: string | null;
  } | null;
}): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    roles: user.roles.map((entry) => entry.role.code),
    teacher: user.teacher
      ? {
          id: user.teacher.id,
          fullName: user.teacher.fullName,
          employeeCode: user.teacher.employeeCode,
          designation: user.teacher.designation,
        }
      : null,
  };
}

export async function loginUser(
  email: string,
  password: string,
  meta: RequestMeta
): Promise<AuthSessionResult> {
  const prisma = getPrisma();

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      roles: { include: { role: true } },
      teacher: true,
    },
  });

  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  if (user.status !== "ACTIVE") {
    throw new AppError(403, "ACCOUNT_INACTIVE", "Account is not active");
  }

  const isPasswordValid = await verifyPassword(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const userDto = mapUserToDto(user);
  const accessToken = signAccessToken({
    sub: userDto.id,
    email: userDto.email,
    roles: userDto.roles,
    teacherId: userDto.teacher?.id ?? null,
  });

  const refresh = signRefreshToken(userDto.id);

  await prisma.$transaction([
    prisma.refreshToken.create({
      data: {
        userId: userDto.id,
        tokenHash: hashToken(refresh.token),
        expiresAt: refresh.expiresAt,
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      },
    }),
    prisma.user.update({
      where: { id: userDto.id },
      data: { lastLoginAt: new Date() },
    }),
  ]);

  return {
    user: userDto,
    accessToken,
    refreshToken: refresh.token,
    refreshTokenExpiresAt: refresh.expiresAt,
  };
}

export async function refreshSession(
  rawRefreshToken: string,
  meta: RequestMeta
): Promise<AuthSessionResult> {
  const prisma = getPrisma();

  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Invalid or expired refresh token");
  }

  const tokenHash = hashToken(rawRefreshToken);
  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          roles: { include: { role: true } },
          teacher: true,
        },
      },
    },
  });

  if (!storedToken || storedToken.userId !== payload.sub) {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Refresh token is not recognized");
  }

  if (storedToken.revokedAt) {
    // Reuse detection: revoke all active refresh tokens for this user
    await prisma.refreshToken.updateMany({
      where: { userId: storedToken.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError(401, "REFRESH_TOKEN_REVOKED", "Refresh token has been revoked");
  }

  if (storedToken.expiresAt <= new Date()) {
    throw new AppError(401, "REFRESH_TOKEN_EXPIRED", "Refresh token has expired");
  }

  if (storedToken.user.status !== "ACTIVE") {
    throw new AppError(403, "ACCOUNT_INACTIVE", "Account is not active");
  }

  const userDto = mapUserToDto(storedToken.user);
  const accessToken = signAccessToken({
    sub: userDto.id,
    email: userDto.email,
    roles: userDto.roles,
    teacherId: userDto.teacher?.id ?? null,
  });

  const nextRefresh = signRefreshToken(userDto.id);

  await prisma.$transaction(async (tx) => {
    const created = await tx.refreshToken.create({
      data: {
        userId: userDto.id,
        tokenHash: hashToken(nextRefresh.token),
        expiresAt: nextRefresh.expiresAt,
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      },
    });

    await tx.refreshToken.update({
      where: { id: storedToken.id },
      data: {
        revokedAt: new Date(),
        replacedByTokenId: created.id,
      },
    });
  });

  return {
    user: userDto,
    accessToken,
    refreshToken: nextRefresh.token,
    refreshTokenExpiresAt: nextRefresh.expiresAt,
  };
}

export async function logoutSession(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const prisma = getPrisma();
  const tokenHash = hashToken(rawRefreshToken);

  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getCurrentUser(userId: string): Promise<AuthUserDto> {
  const prisma = getPrisma();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: { include: { role: true } },
      teacher: true,
    },
  });

  if (!user || user.status !== "ACTIVE") {
    throw new AppError(401, "UNAUTHORIZED", "User account not found or inactive");
  }

  return mapUserToDto(user);
}
