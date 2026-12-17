import type { OrganizationRole, Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

type DbClient = PrismaClient | Prisma.TransactionClient;

export const organizationsRepository = {
  async findBySlug(slug: string, db: DbClient = prisma) {
    return db.organization.findUnique({ where: { slug } });
  },

  async findById(id: string, db: DbClient = prisma) {
    return db.organization.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            members: true,
            projects: { where: { archivedAt: null } },
          },
        },
      },
    });
  },

  async findManyForUser(userId: string) {
    return prisma.organizationMember.findMany({
      where: { userId },
      orderBy: { joinedAt: "asc" },
      select: {
        role: true,
        joinedAt: true,
        organization: {
          include: {
            _count: {
              select: {
                members: true,
                projects: { where: { archivedAt: null } },
              },
            },
          },
        },
      },
    });
  },

  async createWithOwner(
    data: { name: string; slug: string; createdById: string },
    db: DbClient = prisma,
  ) {
    return db.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        createdById: data.createdById,
        members: {
          create: {
            userId: data.createdById,
            role: "OWNER",
          },
        },
      },
      include: {
        _count: {
          select: {
            members: true,
            projects: { where: { archivedAt: null } },
          },
        },
      },
    });
  },

  async update(
    id: string,
    data: Prisma.OrganizationUpdateInput,
    db: DbClient = prisma,
  ) {
    return db.organization.update({
      where: { id },
      data,
      include: {
        _count: {
          select: {
            members: true,
            projects: { where: { archivedAt: null } },
          },
        },
      },
    });
  },

  async delete(id: string, db: DbClient = prisma) {
    return db.organization.delete({ where: { id } });
  },

  async listMembers(organizationId: string) {
    return prisma.organizationMember.findMany({
      where: { organizationId },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
          },
        },
      },
    });
  },

  async findMemberById(
    organizationId: string,
    memberId: string,
    db: DbClient = prisma,
  ) {
    return db.organizationMember.findFirst({
      where: { id: memberId, organizationId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
          },
        },
      },
    });
  },

  async findMemberByUserId(
    organizationId: string,
    userId: string,
    db: DbClient = prisma,
  ) {
    return db.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
  },

  async countOwners(organizationId: string, db: DbClient = prisma) {
    return db.organizationMember.count({
      where: { organizationId, role: "OWNER" },
    });
  },

  async addMember(
    organizationId: string,
    userId: string,
    role: OrganizationRole,
    db: DbClient = prisma,
  ) {
    return db.organizationMember.create({
      data: { organizationId, userId, role },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
          },
        },
      },
    });
  },

  async updateMemberRole(
    memberId: string,
    role: OrganizationRole,
    db: DbClient = prisma,
  ) {
    return db.organizationMember.update({
      where: { id: memberId },
      data: { role },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
          },
        },
      },
    });
  },

  async removeMember(memberId: string, db: DbClient = prisma) {
    return db.organizationMember.delete({
      where: { id: memberId },
    });
  },
};
