import type { AlertSeverity, IncidentStatus, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

export interface ListIncidentsFilter {
  userId: string;
  projectId?: string;
  status?: IncidentStatus;
  severity?: AlertSeverity;
  assigneeId?: string;
  page: number;
  limit: number;
}

export async function listAccessibleIncidents(filter: ListIncidentsFilter) {
  const where: Prisma.IncidentWhereInput = {
    project: {
      archivedAt: null,
      organization: {
        members: { some: { userId: filter.userId } },
      },
    },
    ...(filter.projectId ? { projectId: filter.projectId } : {}),
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.severity ? { severity: filter.severity } : {}),
    ...(filter.assigneeId ? { assigneeId: filter.assigneeId } : {}),
  };

  const skip = (filter.page - 1) * filter.limit;

  const [items, total] = await Promise.all([
    prisma.incident.findMany({
      where,
      orderBy: { triggeredAt: "desc" },
      skip,
      take: filter.limit,
      include: {
        project: { select: { id: true, name: true, slug: true } },
        environment: { select: { id: true, name: true, slug: true } },
        assignee: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.incident.count({ where }),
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

export async function findIncidentByIdForUser(incidentId: string, userId: string) {
  return prisma.incident.findFirst({
    where: {
      id: incidentId,
      project: {
        organization: {
          members: { some: { userId } },
        },
      },
    },
    include: {
      project: { select: { id: true, name: true, slug: true, organizationId: true } },
      environment: { select: { id: true, name: true, slug: true } },
      issue: { select: { id: true, title: true, fingerprint: true, eventCount: true } },
      assignee: { select: { id: true, name: true, email: true } },
      alerts: {
        orderBy: { triggeredAt: "desc" },
        take: 20,
      },
      timeline: {
        orderBy: { createdAt: "asc" },
        include: {
          actor: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });
}
