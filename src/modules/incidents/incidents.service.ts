import { prisma } from "../../lib/prisma.js";
import { BadRequestError, NotFoundError } from "../../utils/app-error.js";
import {
  findIncidentByIdForUser,
  listAccessibleIncidents,
  type ListIncidentsFilter,
} from "./incidents.repository.js";

export async function getIncidents(filter: ListIncidentsFilter) {
  return listAccessibleIncidents(filter);
}

export async function getIncidentDetail(incidentId: string, userId: string) {
  const incident = await findIncidentByIdForUser(incidentId, userId);
  if (!incident) throw new NotFoundError("Incident not found");
  return incident;
}

export async function acknowledgeIncident(incidentId: string, userId: string) {
  const incident = await findIncidentByIdForUser(incidentId, userId);
  if (!incident) throw new NotFoundError("Incident not found");
  if (incident.status === "RESOLVED") {
    throw new BadRequestError("Cannot acknowledge a resolved incident; reopen it first");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: incidentId },
      data: {
        status: "ACKNOWLEDGED",
        acknowledgedAt: incident.acknowledgedAt ?? new Date(),
        assigneeId: incident.assigneeId ?? userId,
      },
    });

    await tx.incidentTimeline.create({
      data: {
        incidentId,
        actorId: userId,
        type: "STATE_CHANGE",
        message: "Incident acknowledged",
        metadata: { from: incident.status, to: "ACKNOWLEDGED" },
      },
    });

    return updated;
  });
}

export async function resolveIncident(incidentId: string, userId: string) {
  const incident = await findIncidentByIdForUser(incidentId, userId);
  if (!incident) throw new NotFoundError("Incident not found");
  if (incident.status === "RESOLVED") {
    return incident;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: incidentId },
      data: {
        status: "RESOLVED",
        resolvedAt: new Date(),
      },
    });

    await tx.incidentTimeline.create({
      data: {
        incidentId,
        actorId: userId,
        type: "STATE_CHANGE",
        message: "Incident resolved",
        metadata: { from: incident.status, to: "RESOLVED" },
      },
    });

    return updated;
  });
}

export async function reopenIncident(incidentId: string, userId: string) {
  const incident = await findIncidentByIdForUser(incidentId, userId);
  if (!incident) throw new NotFoundError("Incident not found");
  if (incident.status !== "RESOLVED") {
    throw new BadRequestError("Only resolved incidents can be reopened");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: incidentId },
      data: {
        status: "TRIGGERED",
        resolvedAt: null,
      },
    });

    await tx.incidentTimeline.create({
      data: {
        incidentId,
        actorId: userId,
        type: "STATE_CHANGE",
        message: "Incident reopened",
        metadata: { from: "RESOLVED", to: "TRIGGERED" },
      },
    });

    return updated;
  });
}

export async function assignIncident(
  incidentId: string,
  userId: string,
  assigneeId: string | null,
) {
  const incident = await findIncidentByIdForUser(incidentId, userId);
  if (!incident) throw new NotFoundError("Incident not found");

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: incidentId },
      data: { assigneeId },
    });

    await tx.incidentTimeline.create({
      data: {
        incidentId,
        actorId: userId,
        type: "ASSIGNMENT",
        message: assigneeId ? `Assigned to user ${assigneeId}` : "Incident unassigned",
        metadata: { assigneeId },
      },
    });

    return updated;
  });
}

export async function addIncidentComment(
  incidentId: string,
  userId: string,
  message: string,
) {
  const incident = await findIncidentByIdForUser(incidentId, userId);
  if (!incident) throw new NotFoundError("Incident not found");

  return prisma.incidentTimeline.create({
    data: {
      incidentId,
      actorId: userId,
      type: "COMMENT",
      message,
    },
    include: {
      actor: { select: { id: true, name: true, email: true } },
    },
  });
}
