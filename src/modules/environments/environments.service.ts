import crypto from "node:crypto";
import { generateSlug } from "../../lib/crypto.js";
import { prisma } from "../../lib/prisma.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../utils/app-error.js";
import type { RequestMeta } from "../../utils/request-meta.js";
import { auditLogsService } from "../audit-logs/audit-logs.service.js";
import { environmentsRepository } from "./environments.repository.js";
import type {
  CreateEnvironmentInput,
  UpdateEnvironmentInput,
} from "./environments.types.js";

export const environmentsService = {
  async list(projectId: string) {
    return environmentsRepository.findManyByProject(projectId);
  },

  async create(
    projectId: string,
    organizationId: string,
    actorUserId: string,
    input: CreateEnvironmentInput,
    meta: RequestMeta,
  ) {
    let slug = input.slug ? generateSlug(input.slug) : generateSlug(input.name);
    if (!slug) {
      slug = `env-${crypto.randomBytes(3).toString("hex")}`;
    }

    const existing = await environmentsRepository.findByProjectAndSlug(
      projectId,
      slug,
    );
    if (existing) {
      throw new ConflictError(
        "An environment with this slug already exists in the project",
      );
    }

    return prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await environmentsRepository.clearDefaultForProject(projectId, tx);
      }

      const environment = await environmentsRepository.create(
        {
          projectId,
          name: input.name,
          slug,
          type: input.type,
          isDefault: input.isDefault,
        },
        tx,
      );

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "environment.created",
          resourceType: "environment",
          resourceId: environment.id,
          metadata: {
            projectId,
            name: environment.name,
            slug: environment.slug,
            type: environment.type,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return environment;
    });
  },

  async update(
    projectId: string,
    environmentId: string,
    organizationId: string,
    actorUserId: string,
    input: UpdateEnvironmentInput,
    meta: RequestMeta,
  ) {
    const existing = await environmentsRepository.findById(
      projectId,
      environmentId,
    );
    if (!existing) {
      throw new NotFoundError("Environment not found");
    }

    if (input.slug && input.slug !== existing.slug) {
      const slugConflict = await environmentsRepository.findByProjectAndSlug(
        projectId,
        input.slug,
      );
      if (slugConflict) {
        throw new ConflictError(
          "An environment with this slug already exists in the project",
        );
      }
    }

    return prisma.$transaction(async (tx) => {
      if (input.isDefault === true && !existing.isDefault) {
        await environmentsRepository.clearDefaultForProject(projectId, tx);
      }

      const updated = await environmentsRepository.update(
        environmentId,
        {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.type !== undefined ? { type: input.type } : {}),
          ...(input.isDefault !== undefined
            ? { isDefault: input.isDefault }
            : {}),
        },
        tx,
      );

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "environment.updated",
          resourceType: "environment",
          resourceId: environmentId,
          metadata: { projectId, ...input },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return updated;
    });
  },

  async remove(
    projectId: string,
    environmentId: string,
    organizationId: string,
    actorUserId: string,
    meta: RequestMeta,
  ) {
    const existing = await environmentsRepository.findById(
      projectId,
      environmentId,
    );
    if (!existing) {
      throw new NotFoundError("Environment not found");
    }

    const total = await environmentsRepository.countByProject(projectId);
    if (total <= 1) {
      throw new BadRequestError(
        "A project must have at least one environment",
      );
    }

    await prisma.$transaction(async (tx) => {
      await environmentsRepository.delete(environmentId, tx);

      if (existing.isDefault) {
        const remaining = await environmentsRepository.findManyByProject(
          projectId,
          tx,
        );
        if (remaining[0]) {
          await environmentsRepository.update(
            remaining[0].id,
            { isDefault: true },
            tx,
          );
        }
      }

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "environment.deleted",
          resourceType: "environment",
          resourceId: environmentId,
          metadata: { projectId, slug: existing.slug },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });
  },
};
