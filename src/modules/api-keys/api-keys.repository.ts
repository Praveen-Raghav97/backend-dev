import type { ApiKeyType, Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

type DbClient = PrismaClient | Prisma.TransactionClient;

export const safeApiKeySelect = {
  id: true,
  projectId: true,
  environmentId: true,
  name: true,
  keyPrefix: true,
  type: true,
  createdById: true,
  lastUsedAt: true,
  expiresAt: true,
  revokedAt: true,
  createdAt: true,
  environment: {
    select: {
      id: true,
      name: true,
      slug: true,
      type: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} as const;

export const apiKeysRepository = {
  async findManyByProject(
    projectId: string,
    includeRevoked: boolean,
    db: DbClient = prisma,
  ) {
    return db.apiKey.findMany({
      where: {
        projectId,
        ...(!includeRevoked ? { revokedAt: null } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: safeApiKeySelect,
    });
  },

  async findById(projectId: string, keyId: string, db: DbClient = prisma) {
    return db.apiKey.findFirst({
      where: { id: keyId, projectId },
      select: safeApiKeySelect,
    });
  },

  async create(
    data: {
      projectId: string;
      environmentId?: string | null;
      name: string;
      keyPrefix: string;
      keyHash: string;
      type: ApiKeyType;
      createdById: string;
      expiresAt?: Date | null;
    },
    db: DbClient = prisma,
  ) {
    return db.apiKey.create({
      data: {
        projectId: data.projectId,
        environmentId: data.environmentId ?? null,
        name: data.name,
        keyPrefix: data.keyPrefix,
        keyHash: data.keyHash,
        type: data.type,
        createdById: data.createdById,
        expiresAt: data.expiresAt ?? null,
      },
      select: safeApiKeySelect,
    });
  },

  async revoke(id: string, db: DbClient = prisma) {
    return db.apiKey.update({
      where: { id },
      data: { revokedAt: new Date() },
      select: safeApiKeySelect,
    });
  },
};
