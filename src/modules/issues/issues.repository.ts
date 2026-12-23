import type { EventLevel, IssueStatus, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

export interface ListIssuesFilter {
  userId: string;
  projectId?: string;
  environmentId?: string;
  status?: IssueStatus;
  level?: EventLevel;
  q?: string;
  page: number;
  limit: number;
}

export async function listAccessibleIssues(filter: ListIssuesFilter) {
  const where: Prisma.IssueWhereInput = {
    project: {
      archivedAt: null,
      organization: {
        members: {
          some: { userId: filter.userId },
        },
      },
    },
    ...(filter.projectId ? { projectId: filter.projectId } : {}),
    ...(filter.environmentId ? { environmentId: filter.environmentId } : {}),
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.level ? { level: filter.level } : {}),
    ...(filter.q
      ? {
          OR: [
            { title: { contains: filter.q, mode: "insensitive" } },
            { exceptionType: { contains: filter.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const skip = (filter.page - 1) * filter.limit;

  const [items, total] = await Promise.all([
    prisma.issue.findMany({
      where,
      orderBy: { lastSeenAt: "desc" },
      skip,
      take: filter.limit,
      select: {
        id: true,
        projectId: true,
        environmentId: true,
        fingerprint: true,
        title: true,
        exceptionType: true,
        status: true,
        level: true,
        eventCount: true,
        firstSeenAt: true,
        lastSeenAt: true,
        resolvedAt: true,
        project: {
          select: { id: true, name: true, slug: true },
        },
        environment: {
          select: { id: true, name: true, slug: true },
        },
      },
    }),
    prisma.issue.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: filter.page,
      limit: filter.limit,
      total,
      totalPages: Math.ceil(total / filter.limit),
    },
  };
}

export async function findIssueByIdForUser(issueId: string, userId: string) {
  return prisma.issue.findFirst({
    where: {
      id: issueId,
      project: {
        organization: {
          members: {
            some: { userId },
          },
        },
      },
    },
    include: {
      project: {
        select: { id: true, name: true, slug: true, organizationId: true },
      },
      environment: {
        select: { id: true, name: true, slug: true },
      },
      events: {
        orderBy: { timestamp: "desc" },
        take: 20,
        select: {
          id: true,
          eventId: true,
          level: true,
          exceptionType: true,
          message: true,
          stacktrace: true,
          release: true,
          serviceName: true,
          tags: true,
          context: true,
          timestamp: true,
          receivedAt: true,
        },
      },
    },
  });
}

export async function updateIssueStatusById(issueId: string, status: IssueStatus) {
  return prisma.issue.update({
    where: { id: issueId },
    data: {
      status,
      resolvedAt: status === "RESOLVED" ? new Date() : null,
    },
    select: {
      id: true,
      status: true,
      resolvedAt: true,
      updatedAt: true,
    },
  });
}
