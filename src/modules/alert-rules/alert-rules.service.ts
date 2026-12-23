import type { EventLevel } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { NotFoundError } from "../../utils/app-error.js";
import {
  createAlertRule,
  deleteAlertRule,
  listAlertRules,
  updateAlertRule,
  verifyProjectAccess,
  type CreateAlertRuleData,
} from "./alert-rules.repository.js";

export async function getProjectAlertRules(projectId: string, userId: string) {
  const project = await verifyProjectAccess(projectId, userId);
  if (!project) throw new NotFoundError("Project not found");
  return listAlertRules(projectId);
}

export async function createProjectAlertRule(
  projectId: string,
  userId: string,
  data: Omit<CreateAlertRuleData, "projectId">,
) {
  const project = await verifyProjectAccess(projectId, userId);
  if (!project) throw new NotFoundError("Project not found");
  return createAlertRule({ ...data, projectId });
}

export async function updateProjectAlertRule(
  projectId: string,
  ruleId: string,
  userId: string,
  data: Partial<Omit<CreateAlertRuleData, "projectId" | "environmentId">>,
) {
  const project = await verifyProjectAccess(projectId, userId);
  if (!project) throw new NotFoundError("Project not found");
  const result = await updateAlertRule(ruleId, projectId, data);
  if (result.count === 0) throw new NotFoundError("Alert rule not found");
  return { updated: true };
}

export async function deleteProjectAlertRule(
  projectId: string,
  ruleId: string,
  userId: string,
) {
  const project = await verifyProjectAccess(projectId, userId);
  if (!project) throw new NotFoundError("Project not found");
  const result = await deleteAlertRule(ruleId, projectId);
  if (result.count === 0) throw new NotFoundError("Alert rule not found");
  return { deleted: true };
}

export interface EvaluateRulesInput {
  projectId: string;
  environmentId: string | null;
  issueId: string;
  issueTitle: string;
  level: EventLevel;
}

/**
 * Evaluates active alert rules for a newly ingested event.
 * Respects time windows, minimum event thresholds, and cooldowns,
 * and ensures at most one active (TRIGGERED/ACKNOWLEDGED) incident per issue.
 */
export async function evaluateAlertRulesForEvent(input: EvaluateRulesInput): Promise<void> {
  const rules = await prisma.alertRule.findMany({
    where: {
      projectId: input.projectId,
      isActive: true,
      OR: [
        { environmentId: null },
        ...(input.environmentId ? [{ environmentId: input.environmentId }] : []),
      ],
    },
  });

  if (rules.length === 0) return;

  const now = new Date();

  for (const rule of rules) {
    if (rule.levelFilter && rule.levelFilter !== input.level) {
      continue;
    }

    const windowStart = new Date(now.getTime() - rule.windowMinutes * 60_000);
    const eventCount = await prisma.event.count({
      where: {
        issueId: input.issueId,
        timestamp: { gte: windowStart },
      },
    });

    if (eventCount < rule.minEvents) {
      continue;
    }

    // Check cooldown for this rule + issue
    const cooldownStart = new Date(now.getTime() - rule.cooldownMinutes * 60_000);
    const recentAlert = await prisma.alert.findFirst({
      where: {
        alertRuleId: rule.id,
        issueId: input.issueId,
        triggeredAt: { gte: cooldownStart },
      },
      select: { id: true },
    });

    if (recentAlert) {
      continue;
    }

    // Find existing active incident for this issue, or create a new one
    await prisma.$transaction(async (tx) => {
      let incident = await tx.incident.findFirst({
        where: {
          issueId: input.issueId,
          status: { in: ["TRIGGERED", "ACKNOWLEDGED"] },
        },
        select: { id: true },
      });

      if (!incident) {
        incident = await tx.incident.create({
          data: {
            projectId: input.projectId,
            environmentId: input.environmentId,
            issueId: input.issueId,
            title: input.issueTitle,
            status: "TRIGGERED",
            severity: rule.severity,
            triggeredAt: now,
          },
          select: { id: true },
        });

        await tx.incidentTimeline.create({
          data: {
            incidentId: incident.id,
            type: "STATE_CHANGE",
            message: `Incident triggered by alert rule "${rule.name}" (${eventCount} events in ${rule.windowMinutes}m)`,
            metadata: { status: "TRIGGERED", ruleId: rule.id, eventCount },
          },
        });
      }

      await tx.alert.create({
        data: {
          projectId: input.projectId,
          alertRuleId: rule.id,
          issueId: input.issueId,
          incidentId: incident.id,
          severity: rule.severity,
          eventCount,
          triggeredAt: now,
        },
      });
    });
  }
}
