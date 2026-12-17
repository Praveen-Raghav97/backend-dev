import type { EnvironmentType, Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

type DbClient = PrismaClient | Prisma.TransactionClient;

export const environmentsRepository = {
  async findManyByProject(projectId: string, db: DbClient = prisma) {
    return db.environment.findMany({
      where: { projectId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
  },

  async findById(
    projectId: string,
    environmentId: string,
    db: DbClient = prisma,
  ) {
    return db.environment.findFirst({
      where: { id: environmentId, projectId },
    });
  },

  async findByProjectAndSlug(
    projectId: string,
    slug: string,
    db: DbClient = prisma,
  ) {
    return db.environment.findUnique({
      where: { projectId_slug: { projectId, slug } },
    });
  },

  async countByProject(projectId: string, db: DbClient = prisma) {
    return db.environment.count({ where: { projectId } });
  },

  async clearDefaultForProject(projectId: string, db: DbClient = prisma) {
    return db.environment.updateMany({
      where: { projectId, isDefault: true },
      data: { isDefault: false },
    });
  },

  async create(
    data: {
      projectId: string;
      name: string;
      slug: string;
      type: EnvironmentType;
      isDefault: boolean;
    },
    db: DbClient = prisma,
  ) {
    return db.environment.create({ data });
  },

  async update(
    id: string,
    data: Prisma.EnvironmentUpdateInput,
    db: DbClient = prisma,
  ) {
    return db.environment.update({
      where: { id },
      data,
    });
  },

  async delete(id: string, db: DbClient = prisma) {
    return db.environment.delete({ where: { id } });
  },
};
