import type { AlertSeverity, EventLevel } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

export interface CreateAlertRuleData {
  projectId: string;
  environmentId?: string | null;
  name: string;
  isActive: boolean;
  minEvents: number;
  windowMinutes: number;
  cooldownMinutes: number;
  severity: AlertSeverity;
  levelFilter?: EventLevel | null;
}

export async function verifyProjectAccess(projectId: string, userId: string) {
  return prisma.project.findFirst({
    where: {
      id: projectId,
      archivedAt: null,
      organization: {
        members: { some: { userId } },
      },
    },
    select: { id: true, organizationId: true },
  });
}

export async function listAlertRules(projectId: string) {
  return prisma.alertRule.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: {
      environment: { select: { id: true, name: true, slug: true } },
    },
  });
}

export async function createAlertRule(data: CreateAlertRuleData) {
  return prisma.alertRule.create({
    data,
    include: {
      environment: { select: { id: true, name: true, slug: true } },
    },
  });
}

export async function updateAlertRule(
  ruleId: string,
  projectId: string,
  data: Partial<Omit<CreateAlertRuleData, "projectId" | "environmentId">>,
) {
  return prisma.alertRule.updateMany({
    where: { id: ruleId, projectId },
    data,
  });
}

export async function deleteAlertRule(ruleId: string, projectId: string) {
  return prisma.alertRule.deleteMany({
    where: { id: ruleId, projectId },
  });
}
