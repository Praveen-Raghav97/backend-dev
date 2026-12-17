import crypto from "node:crypto";
import type { OrganizationRole } from "@prisma/client";
import { generateApiKey, generateSlug } from "../../lib/crypto.js";
import { prisma } from "../../lib/prisma.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../utils/app-error.js";
import type { RequestMeta } from "../../utils/request-meta.js";
import { auditLogsService } from "../audit-logs/audit-logs.service.js";
import { projectsRepository } from "./projects.repository.js";
import type {
  CreateProjectInput,
  ListProjectsQuery,
  UpdateProjectInput,
} from "./projects.types.js";

export const projectsService = {
  async list(userId: string, query: ListProjectsQuery) {
    if (query.organizationId) {
      const membership = await prisma.organizationMember.findUnique({
        where: {
          organizationId_userId: {
            organizationId: query.organizationId,
            userId,
          },
        },
        select: { id: true },
      });
      if (!membership) {
        throw new ForbiddenError("You do not have access to this organization");
      }
    }

    const { items, total } = await projectsRepository.findManyAccessible(
      userId,
      query,
    );

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async create(
    userId: string,
    input: CreateProjectInput,
    meta: RequestMeta,
  ) {
    let slug = input.slug ? generateSlug(input.slug) : generateSlug(input.name);
    if (!slug) {
      slug = `project-${crypto.randomBytes(3).toString("hex")}`;
    }

    const existing = await projectsRepository.findByOrgAndSlug(
      input.organizationId,
      slug,
    );
    if (existing) {
      if (input.slug) {
        throw new ConflictError(
          "A project with this slug already exists in the organization",
        );
      }
      slug = `${slug}-${crypto.randomBytes(3).toString("hex")}`;
    }

    return prisma.$transaction(async (tx) => {
      const project = await projectsRepository.create(
        {
          organizationId: input.organizationId,
          name: input.name,
          slug,
          platform: input.platform,
          description: input.description,
          createdById: userId,
        },
        tx,
      );

      const generated = generateApiKey("INGESTION", "development");
      const defaultKey = await tx.apiKey.create({
        data: {
          projectId: project.id,
          name: "Default Ingestion Key",
          keyPrefix: generated.keyPrefix,
          keyHash: generated.keyHash,
          type: "INGESTION",
          createdById: userId,
        },
        select: {
          id: true,
          projectId: true,
          environmentId: true,
          name: true,
          keyPrefix: true,
          type: true,
          createdAt: true,
        },
      });

      await auditLogsService.record(
        {
          organizationId: input.organizationId,
          actorUserId: userId,
          action: "project.created",
          resourceType: "project",
          resourceId: project.id,
          metadata: {
            name: project.name,
            slug: project.slug,
            platform: project.platform,
            environments: project.environments.map((e) => e.slug),
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      await auditLogsService.record(
        {
          organizationId: input.organizationId,
          actorUserId: userId,
          action: "api_key.created",
          resourceType: "api_key",
          resourceId: defaultKey.id,
          metadata: {
            projectId: project.id,
            keyPrefix: defaultKey.keyPrefix,
            type: defaultKey.type,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return {
        project,
        initialApiKey: {
          ...defaultKey,
          rawKey: generated.rawKey,
        },
      };
    });
  },

  async getById(projectId: string, role: OrganizationRole) {
    const project = await projectsRepository.findByIdWithDetails(projectId);
    if (!project) {
      throw new NotFoundError("Project not found");
    }
    return { ...project, role };
  },

  async update(
    projectId: string,
    organizationId: string,
    actorUserId: string,
    input: UpdateProjectInput,
    meta: RequestMeta,
  ) {
    if (input.slug) {
      const existing = await projectsRepository.findByOrgAndSlug(
        organizationId,
        input.slug,
      );
      if (existing && existing.id !== projectId) {
        throw new ConflictError(
          "A project with this slug already exists in the organization",
        );
      }
    }

    return prisma.$transaction(async (tx) => {
      const updated = await projectsRepository.update(
        projectId,
        {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.platform !== undefined ? { platform: input.platform } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
        },
        tx,
      );

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "project.updated",
          resourceType: "project",
          resourceId: projectId,
          metadata: { ...input },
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
    organizationId: string,
    actorUserId: string,
    actorRole: OrganizationRole,
    hard: boolean,
    meta: RequestMeta,
  ) {
    if (hard && actorRole !== "OWNER") {
      throw new ForbiddenError("Only an organization OWNER can permanently delete a project");
    }

    await prisma.$transaction(async (tx) => {
      if (hard) {
        await projectsRepository.hardDelete(projectId, tx);
      } else {
        await projectsRepository.archive(projectId, tx);
      }

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: hard ? "project.deleted" : "project.archived",
          resourceType: "project",
          resourceId: projectId,
          metadata: { hard },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });
  },
};
