import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import type { ListProjectsQuery } from "./projects.types.js";

type DbClient = PrismaClient | Prisma.TransactionClient;

export const projectsRepository = {
  async findByOrgAndSlug(
    organizationId: string,
    slug: string,
    db: DbClient = prisma,
  ) {
    return db.project.findUnique({
      where: { organizationId_slug: { organizationId, slug } },
    });
  },

  async findByIdWithDetails(id: string, db: DbClient = prisma) {
    return db.project.findUnique({
      where: { id },
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
        environments: {
          orderBy: { createdAt: "asc" },
        },
        _count: {
          select: {
            apiKeys: { where: { revokedAt: null } },
          },
        },
      },
    });
  },

  async findManyAccessible(userId: string, query: ListProjectsQuery) {
    const where: Prisma.ProjectWhereInput = {
      organization: {
        members: {
          some: { userId },
        },
      },
      ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      ...(!query.includeArchived ? { archivedAt: null } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { slug: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.project.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
        include: {
          organization: {
            select: { id: true, name: true, slug: true },
          },
          environments: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              name: true,
              slug: true,
              type: true,
              isDefault: true,
            },
          },
          _count: {
            select: {
              apiKeys: { where: { revokedAt: null } },
            },
          },
        },
      }),
      prisma.project.count({ where }),
    ]);

    return { items, total };
  },

  async create(
    data: {
      organizationId: string;
      name: string;
      slug: string;
      platform: string;
      description?: string;
      createdById: string;
    },
    db: DbClient = prisma,
  ) {
    return db.project.create({
      data: {
        organizationId: data.organizationId,
        name: data.name,
        slug: data.slug,
        platform: data.platform,
        description: data.description ?? null,
        createdById: data.createdById,
        environments: {
          create: [
            {
              name: "Development",
              slug: "development",
              type: "DEVELOPMENT",
              isDefault: true,
            },
            {
              name: "Staging",
              slug: "staging",
              type: "STAGING",
              isDefault: false,
            },
            {
              name: "Production",
              slug: "production",
              type: "PRODUCTION",
              isDefault: false,
            },
          ],
        },
      },
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
        environments: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  },

  async update(
    id: string,
    data: Prisma.ProjectUpdateInput,
    db: DbClient = prisma,
  ) {
    return db.project.update({
      where: { id },
      data,
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
        environments: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  },

  async archive(id: string, db: DbClient = prisma) {
    return db.project.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  },

  async hardDelete(id: string, db: DbClient = prisma) {
    return db.project.delete({
      where: { id },
    });
  },
};
