import type { EventLevel, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

export interface CreateEventWithIssueParams {
  eventId: string;
  projectId: string;
  environmentId: string | null;
  fingerprint: string;
  title: string;
  level: EventLevel;
  exceptionType: string;
  message: string;
  stacktrace?: Prisma.InputJsonValue;
  release?: string;
  serviceName?: string;
  tags?: Prisma.InputJsonValue;
  context?: Prisma.InputJsonValue;
  timestamp: Date;
}

export async function findEnvironmentIdBySlug(
  projectId: string,
  slug: string,
): Promise<string | null> {
  const env = await prisma.environment.findUnique({
    where: {
      projectId_slug: {
        projectId,
        slug,
      },
    },
    select: { id: true },
  });
  return env?.id ?? null;
}

export async function findExistingEvent(projectId: string, eventId: string) {
  return prisma.event.findUnique({
    where: {
      projectId_eventId: {
        projectId,
        eventId,
      },
    },
    select: {
      id: true,
      eventId: true,
      issueId: true,
      receivedAt: true,
    },
  });
}

export async function upsertIssueAndCreateEvent(params: CreateEventWithIssueParams) {
  return prisma.$transaction(async (tx) => {
    const issue = await tx.issue.upsert({
      where: {
        projectId_fingerprint: {
          projectId: params.projectId,
          fingerprint: params.fingerprint,
        },
      },
      create: {
        projectId: params.projectId,
        environmentId: params.environmentId,
        fingerprint: params.fingerprint,
        title: params.title,
        exceptionType: params.exceptionType,
        level: params.level,
        eventCount: 1,
        firstSeenAt: params.timestamp,
        lastSeenAt: params.timestamp,
        status: "OPEN",
      },
      update: {
        eventCount: { increment: 1 },
        lastSeenAt: params.timestamp,
        status: "OPEN",
        resolvedAt: null,
      },
      select: {
        id: true,
        fingerprint: true,
        eventCount: true,
        status: true,
      },
    });

    const event = await tx.event.create({
      data: {
        eventId: params.eventId,
        projectId: params.projectId,
        environmentId: params.environmentId,
        issueId: issue.id,
        level: params.level,
        exceptionType: params.exceptionType,
        message: params.message,
        stacktrace: params.stacktrace,
        release: params.release,
        serviceName: params.serviceName,
        tags: params.tags,
        context: params.context,
        timestamp: params.timestamp,
      },
      select: {
        id: true,
        eventId: true,
        issueId: true,
        receivedAt: true,
      },
    });

    return { event, issue };
  });
}
