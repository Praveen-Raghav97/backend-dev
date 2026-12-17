import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

type DbClient = PrismaClient | Prisma.TransactionClient;

export const safeUserSelect = {
  id: true,
  email: true,
  name: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const authRepository = {
  async findUserByEmail(email: string, db: DbClient = prisma) {
    return db.user.findUnique({
      where: { email },
    });
  },

  async findUserById(id: string, db: DbClient = prisma) {
    return db.user.findUnique({
      where: { id },
      select: {
        ...safeUserSelect,
        memberships: {
          orderBy: { joinedAt: "asc" },
          select: {
            role: true,
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    });
  },

  async findUserAuthRecordById(id: string, db: DbClient = prisma) {
    return db.user.findUnique({
      where: { id },
    });
  },

  async createUser(
    data: { email: string; name: string; passwordHash: string },
    db: DbClient = prisma,
  ) {
    return db.user.create({
      data,
      select: safeUserSelect,
    });
  },

  async updateUser(
    id: string,
    data: Prisma.UserUpdateInput,
    db: DbClient = prisma,
  ) {
    return db.user.update({
      where: { id },
      data,
      select: safeUserSelect,
    });
  },

  async createRefreshToken(
    data: {
      id: string;
      userId: string;
      tokenHash: string;
      expiresAt: Date;
      userAgent?: string | null;
      ipAddress?: string | null;
    },
    db: DbClient = prisma,
  ) {
    return db.refreshToken.create({ data });
  },

  async findRefreshTokenById(id: string, db: DbClient = prisma) {
    return db.refreshToken.findUnique({
      where: { id },
    });
  },

  async revokeRefreshToken(id: string, db: DbClient = prisma) {
    return db.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  },

  async revokeRefreshTokenByHash(tokenHash: string, db: DbClient = prisma) {
    return db.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async revokeAllUserRefreshTokens(userId: string, db: DbClient = prisma) {
    return db.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
};
