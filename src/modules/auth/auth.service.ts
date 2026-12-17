import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { env } from "../../config/env.js";
import {
  generateSlug,
  hashPassword,
  hashToken,
  timingSafeEqualHex,
  verifyPassword,
} from "../../lib/crypto.js";
import {
  parseDurationToMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../lib/jwt.js";
import { prisma } from "../../lib/prisma.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "../../utils/app-error.js";
import type { RequestMeta } from "../../utils/request-meta.js";
import { auditLogsService } from "../audit-logs/audit-logs.service.js";
import { authRepository } from "./auth.repository.js";
import type {
  AuthOrganizationSummary,
  AuthResponse,
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  SafeUser,
  UpdateProfileInput,
} from "./auth.types.js";

async function issueSessionTokens(
  user: { id: string; email: string; name: string },
  meta: RequestMeta,
  db?: Prisma.TransactionClient,
) {
  const tokenId = crypto.randomUUID();
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user.id, tokenId);
  const refreshExpiresAt = new Date(
    Date.now() + parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN),
  );

  await authRepository.createRefreshToken(
    {
      id: tokenId,
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
    db,
  );

  return {
    accessToken,
    refreshToken,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  };
}

function mapOrganizations(
  memberships: Array<{
    role: AuthOrganizationSummary["role"];
    organization: { id: string; name: string; slug: string };
  }>,
): AuthOrganizationSummary[] {
  return memberships.map((m) => ({
    id: m.organization.id,
    name: m.organization.name,
    slug: m.organization.slug,
    role: m.role,
  }));
}

async function generateUniqueOrgSlug(
  name: string,
  tx: Prisma.TransactionClient,
): Promise<string> {
  const baseSlug = generateSlug(name) || "org";
  const existing = await tx.organization.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });
  if (!existing) {
    return baseSlug;
  }
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${baseSlug}-${suffix}`;
}

export const authService = {
  async register(
    input: RegisterInput,
    meta: RequestMeta,
  ): Promise<AuthResponse> {
    const existing = await authRepository.findUserByEmail(input.email);
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await hashPassword(input.password);

    return prisma.$transaction(async (tx) => {
      const user = await authRepository.createUser(
        {
          name: input.name,
          email: input.email,
          passwordHash,
        },
        tx,
      );

      const organizations: AuthOrganizationSummary[] = [];

      if (input.organizationName) {
        const slug = await generateUniqueOrgSlug(input.organizationName, tx);
        const org = await tx.organization.create({
          data: {
            name: input.organizationName,
            slug,
            createdById: user.id,
            members: {
              create: {
                userId: user.id,
                role: "OWNER",
              },
            },
          },
        });

        await auditLogsService.record(
          {
            organizationId: org.id,
            actorUserId: user.id,
            action: "organization.created",
            resourceType: "organization",
            resourceId: org.id,
            metadata: { name: org.name, slug: org.slug, via: "signup" },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          },
          tx,
        );

        organizations.push({
          id: org.id,
          name: org.name,
          slug: org.slug,
          role: "OWNER",
        });
      }

      const tokens = await issueSessionTokens(user, meta, tx);

      return {
        user,
        organizations,
        tokens,
      };
    });
  },

  async login(input: LoginInput, meta: RequestMeta): Promise<AuthResponse> {
    const userRecord = await authRepository.findUserByEmail(input.email);
    if (!userRecord) {
      throw new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
    }

    const isValid = await verifyPassword(input.password, userRecord.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
    }

    if (!userRecord.isActive) {
      throw new UnauthorizedError("Account is disabled", "ACCOUNT_DISABLED");
    }

    const updatedUser = await authRepository.updateUser(userRecord.id, {
      lastLoginAt: new Date(),
    });

    const userWithOrgs = await authRepository.findUserById(userRecord.id);
    const organizations = userWithOrgs
      ? mapOrganizations(userWithOrgs.memberships)
      : [];

    const tokens = await issueSessionTokens(updatedUser, meta);

    return {
      user: updatedUser,
      organizations,
      tokens,
    };
  },

  async refresh(
    rawRefreshToken: string,
    meta: RequestMeta,
  ): Promise<AuthResponse> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError("Refresh token is required", "INVALID_TOKEN");
    }

    const decoded = verifyRefreshToken(rawRefreshToken);
    const stored = await authRepository.findRefreshTokenById(decoded.jti);

    if (!stored || stored.userId !== decoded.sub) {
      throw new UnauthorizedError("Invalid refresh token", "INVALID_TOKEN");
    }

    const incomingHash = hashToken(rawRefreshToken);
    if (!timingSafeEqualHex(stored.tokenHash, incomingHash)) {
      throw new UnauthorizedError("Invalid refresh token", "INVALID_TOKEN");
    }

    // Reuse detection: if a previously rotated/revoked token is replayed, revoke all user sessions
    if (stored.revokedAt !== null) {
      await authRepository.revokeAllUserRefreshTokens(stored.userId);
      throw new UnauthorizedError(
        "Refresh token reuse detected; all sessions revoked",
        "TOKEN_REUSE_DETECTED",
      );
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedError("Refresh token has expired", "TOKEN_EXPIRED");
    }

    const userWithOrgs = await authRepository.findUserById(stored.userId);
    if (!userWithOrgs || !userWithOrgs.isActive) {
      throw new UnauthorizedError("Account is inactive or no longer exists");
    }

    const tokens = await prisma.$transaction(async (tx) => {
      await authRepository.revokeRefreshToken(stored.id, tx);
      return issueSessionTokens(userWithOrgs, meta, tx);
    });

    const { memberships, ...user } = userWithOrgs;

    return {
      user,
      organizations: mapOrganizations(memberships),
      tokens,
    };
  },

  async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    await authRepository.revokeRefreshTokenByHash(hashToken(rawRefreshToken));
  },

  async getMe(userId: string): Promise<{
    user: SafeUser;
    organizations: AuthOrganizationSummary[];
  }> {
    const userWithOrgs = await authRepository.findUserById(userId);
    if (!userWithOrgs) {
      throw new NotFoundError("User not found");
    }
    const { memberships, ...user } = userWithOrgs;
    return {
      user,
      organizations: mapOrganizations(memberships),
    };
  },

  async updateProfile(
    userId: string,
    input: UpdateProfileInput,
  ): Promise<SafeUser> {
    return authRepository.updateUser(userId, { name: input.name });
  },

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
    meta: RequestMeta,
  ): Promise<AuthResponse> {
    const userRecord = await authRepository.findUserAuthRecordById(userId);
    if (!userRecord) {
      throw new NotFoundError("User not found");
    }

    const isCurrentValid = await verifyPassword(
      input.currentPassword,
      userRecord.passwordHash,
    );
    if (!isCurrentValid) {
      throw new BadRequestError(
        "Current password is incorrect",
        undefined,
        "INVALID_CURRENT_PASSWORD",
      );
    }

    const newPasswordHash = await hashPassword(input.newPassword);

    const { updatedUser, tokens } = await prisma.$transaction(async (tx) => {
      const updated = await authRepository.updateUser(
        userId,
        { passwordHash: newPasswordHash },
        tx,
      );
      await authRepository.revokeAllUserRefreshTokens(userId, tx);
      const nextTokens = await issueSessionTokens(updated, meta, tx);
      return { updatedUser: updated, tokens: nextTokens };
    });

    const userWithOrgs = await authRepository.findUserById(userId);
    const organizations = userWithOrgs
      ? mapOrganizations(userWithOrgs.memberships)
      : [];

    return {
      user: updatedUser,
      organizations,
      tokens,
    };
  },
};
