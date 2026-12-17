import crypto from "node:crypto";
import type { OrganizationRole } from "@prisma/client";
import { generateSlug } from "../../lib/crypto.js";
import { prisma } from "../../lib/prisma.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../utils/app-error.js";
import type { RequestMeta } from "../../utils/request-meta.js";
import { auditLogsService } from "../audit-logs/audit-logs.service.js";
import { organizationsRepository } from "./organizations.repository.js";
import type {
  AddMemberInput,
  CreateOrganizationInput,
  UpdateMemberRoleInput,
  UpdateOrganizationInput,
} from "./organizations.types.js";

export const organizationsService = {
  async create(
    userId: string,
    input: CreateOrganizationInput,
    meta: RequestMeta,
  ) {
    let slug = input.slug ? generateSlug(input.slug) : generateSlug(input.name);
    if (!slug) {
      slug = `org-${crypto.randomBytes(3).toString("hex")}`;
    }

    const existing = await organizationsRepository.findBySlug(slug);
    if (existing) {
      if (input.slug) {
        throw new ConflictError("An organization with this slug already exists");
      }
      slug = `${slug}-${crypto.randomBytes(3).toString("hex")}`;
    }

    return prisma.$transaction(async (tx) => {
      const org = await organizationsRepository.createWithOwner(
        {
          name: input.name,
          slug,
          createdById: userId,
        },
        tx,
      );

      await auditLogsService.record(
        {
          organizationId: org.id,
          actorUserId: userId,
          action: "organization.created",
          resourceType: "organization",
          resourceId: org.id,
          metadata: { name: org.name, slug: org.slug },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return { ...org, role: "OWNER" as OrganizationRole };
    });
  },

  async listForUser(userId: string) {
    const memberships = await organizationsRepository.findManyForUser(userId);
    return memberships.map((m) => ({
      ...m.organization,
      role: m.role,
      joinedAt: m.joinedAt,
    }));
  },

  async getById(organizationId: string, role: OrganizationRole) {
    const org = await organizationsRepository.findById(organizationId);
    if (!org) {
      throw new NotFoundError("Organization not found");
    }
    return { ...org, role };
  },

  async update(
    organizationId: string,
    actorUserId: string,
    actorRole: OrganizationRole,
    input: UpdateOrganizationInput,
    meta: RequestMeta,
  ) {
    if (input.slug) {
      const existing = await organizationsRepository.findBySlug(input.slug);
      if (existing && existing.id !== organizationId) {
        throw new ConflictError("An organization with this slug already exists");
      }
    }

    return prisma.$transaction(async (tx) => {
      const updated = await organizationsRepository.update(
        organizationId,
        {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
        },
        tx,
      );

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "organization.updated",
          resourceType: "organization",
          resourceId: organizationId,
          metadata: { ...input },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return { ...updated, role: actorRole };
    });
  },

  async delete(organizationId: string) {
    await organizationsRepository.delete(organizationId);
  },

  async listMembers(organizationId: string) {
    return organizationsRepository.listMembers(organizationId);
  },

  async addMember(
    organizationId: string,
    actorUserId: string,
    actorRole: OrganizationRole,
    input: AddMemberInput,
    meta: RequestMeta,
  ) {
    if (input.role === "OWNER" && actorRole !== "OWNER") {
      throw new ForbiddenError("Only an organization OWNER can add another OWNER");
    }

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, name: true, email: true, isActive: true },
    });

    if (!user) {
      throw new NotFoundError("No user found with that email address");
    }

    const existingMembership = await organizationsRepository.findMemberByUserId(
      organizationId,
      user.id,
    );
    if (existingMembership) {
      throw new ConflictError("User is already a member of this organization");
    }

    return prisma.$transaction(async (tx) => {
      const member = await organizationsRepository.addMember(
        organizationId,
        user.id,
        input.role,
        tx,
      );

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "member.added",
          resourceType: "organization_member",
          resourceId: member.id,
          metadata: {
            targetUserId: user.id,
            targetEmail: user.email,
            role: input.role,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return member;
    });
  },

  async updateMemberRole(
    organizationId: string,
    memberId: string,
    actorUserId: string,
    actorRole: OrganizationRole,
    input: UpdateMemberRoleInput,
    meta: RequestMeta,
  ) {
    const targetMember = await organizationsRepository.findMemberById(
      organizationId,
      memberId,
    );
    if (!targetMember) {
      throw new NotFoundError("Organization member not found");
    }

    if (
      (targetMember.role === "OWNER" || input.role === "OWNER") &&
      actorRole !== "OWNER"
    ) {
      throw new ForbiddenError("Only an organization OWNER can modify OWNER roles");
    }

    if (targetMember.role === "OWNER" && input.role !== "OWNER") {
      const ownerCount = await organizationsRepository.countOwners(organizationId);
      if (ownerCount <= 1) {
        throw new BadRequestError("Organization must have at least one OWNER");
      }
    }

    return prisma.$transaction(async (tx) => {
      const updated = await organizationsRepository.updateMemberRole(
        memberId,
        input.role,
        tx,
      );

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: "member.role_updated",
          resourceType: "organization_member",
          resourceId: memberId,
          metadata: {
            targetUserId: targetMember.userId,
            previousRole: targetMember.role,
            newRole: input.role,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return updated;
    });
  },

  async removeMember(
    organizationId: string,
    memberId: string,
    actorUserId: string,
    actorRole: OrganizationRole,
    meta: RequestMeta,
  ) {
    const targetMember = await organizationsRepository.findMemberById(
      organizationId,
      memberId,
    );
    if (!targetMember) {
      throw new NotFoundError("Organization member not found");
    }

    const isSelf = targetMember.userId === actorUserId;
    if (!isSelf && actorRole !== "OWNER" && actorRole !== "ADMIN") {
      throw new ForbiddenError("You do not have permission to remove members");
    }

    if (!isSelf && targetMember.role === "OWNER" && actorRole !== "OWNER") {
      throw new ForbiddenError("Only an organization OWNER can remove an OWNER");
    }

    if (targetMember.role === "OWNER") {
      const ownerCount = await organizationsRepository.countOwners(organizationId);
      if (ownerCount <= 1) {
        throw new BadRequestError("Cannot remove the last OWNER of the organization");
      }
    }

    await prisma.$transaction(async (tx) => {
      await organizationsRepository.removeMember(memberId, tx);

      await auditLogsService.record(
        {
          organizationId,
          actorUserId,
          action: isSelf ? "member.left" : "member.removed",
          resourceType: "organization_member",
          resourceId: memberId,
          metadata: {
            targetUserId: targetMember.userId,
            targetEmail: targetMember.user.email,
            role: targetMember.role,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });
  },
};
