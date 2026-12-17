import type { OrganizationRole } from "@prisma/client";
import { generateApiKey } from "../../lib/crypto.js";
import { prisma } from "../../lib/prisma.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "../../utils/app-error.js";
import type { RequestMeta } from "../../utils/request-meta.js";
import { auditLogsService } from "../audit-logs/audit-logs.service.js";
import { apiKeysRepository } from "./api-keys.repository.js";
import type { CreateApiKeyInput } from "./api-keys.types.js";

export const apiKeysService = {
  async list(projectId: string, includeRevoked: boolean) {
    return apiKeysRepository.findManyByProject(projectId, includeRevoked);
  },

  async create(
    projectId: string,
    organizationId: string,
    actorUserId: string,
    actorRole: OrganizationRole,
    input: CreateApiKeyInput,
    meta: RequestMeta,
  ) {
    if (
      input.type === "MANAGEMENT" &&
      actorRole !== "OWNER" &&
      actorRole !== "ADMIN"
    ) {
      throw new ForbiddenError(
        "Only organization OWNER or ADMIN can create MANAGEMENT API keys",
      );
    }

    let environmentSlug: string | null = null;
    if (input.environmentId) {
      const envRecord = await prisma.environment.findFirst({
        where: { id: input.environmentId, projectId },
        select: { id: true, slug: true },
      });
      if (!envRecord) {
        throw new BadRequestError(
          "Environment does not exist in this project",
        );
      }
      environmentSlug = envRecord.slug;
    }

    const generated = generateApiKey(input.type, environmentSlug);

    return prisma.$transaction(async (tx) => {
      const created = await apiKeysRepository.create(
        {
          projectId,
          environmentId: input.environmentId ?? null,
          name: input.name,
          keyPrefix: generated.keyPrefix,
          keyHash: generated.keyHash,
          type: input.type,
          createdById: actorUserId,
          expiresAt: input.expiresAt ?? null,
        },
        tx,
      );

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "api_key.created",
          resourceType: "api_key",
          resourceId: created.id,
          metadata: {
            projectId,
            environmentId: created.environmentId,
            keyPrefix: created.keyPrefix,
            type: created.type,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      // rawKey is returned ONCE on creation and is never retrievable again
      return {
        ...created,
        rawKey: generated.rawKey,
      };
    });
  },

  async rotate(
    projectId: string,
    keyId: string,
    organizationId: string,
    actorUserId: string,
    actorRole: OrganizationRole,
    meta: RequestMeta,
  ) {
    const existing = await apiKeysRepository.findById(projectId, keyId);
    if (!existing) {
      throw new NotFoundError("API key not found");
    }
    if (existing.revokedAt) {
      throw new BadRequestError("Cannot rotate a revoked API key");
    }
    if (
      existing.type === "MANAGEMENT" &&
      actorRole !== "OWNER" &&
      actorRole !== "ADMIN"
    ) {
      throw new ForbiddenError(
        "Only organization OWNER or ADMIN can rotate MANAGEMENT API keys",
      );
    }

    const generated = generateApiKey(
      existing.type,
      existing.environment?.slug ?? null,
    );

    return prisma.$transaction(async (tx) => {
      await apiKeysRepository.revoke(existing.id, tx);

      const rotated = await apiKeysRepository.create(
        {
          projectId,
          environmentId: existing.environmentId,
          name: existing.name,
          keyPrefix: generated.keyPrefix,
          keyHash: generated.keyHash,
          type: existing.type,
          createdById: actorUserId,
          expiresAt: existing.expiresAt,
        },
        tx,
      );

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "api_key.rotated",
          resourceType: "api_key",
          resourceId: rotated.id,
          metadata: {
            projectId,
            replacedKeyId: existing.id,
            replacedKeyPrefix: existing.keyPrefix,
            newKeyPrefix: rotated.keyPrefix,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return {
        ...rotated,
        rawKey: generated.rawKey,
      };
    });
  },

  async revoke(
    projectId: string,
    keyId: string,
    organizationId: string,
    actorUserId: string,
    actorRole: OrganizationRole,
    meta: RequestMeta,
  ) {
    const existing = await apiKeysRepository.findById(projectId, keyId);
    if (!existing) {
      throw new NotFoundError("API key not found");
    }
    if (existing.revokedAt) {
      throw new BadRequestError("API key is already revoked");
    }
    if (
      existing.type === "MANAGEMENT" &&
      actorRole !== "OWNER" &&
      actorRole !== "ADMIN"
    ) {
      throw new ForbiddenError(
        "Only organization OWNER or ADMIN can revoke MANAGEMENT API keys",
      );
    }

    return prisma.$transaction(async (tx) => {
      const revoked = await apiKeysRepository.revoke(existing.id, tx);

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "api_key.revoked",
          resourceType: "api_key",
          resourceId: existing.id,
          metadata: {
            projectId,
            keyPrefix: existing.keyPrefix,
            type: existing.type,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return revoked;
    });
  },
};
