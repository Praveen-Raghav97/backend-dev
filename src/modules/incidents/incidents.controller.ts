import type { RequestHandler } from "express";
import type { AlertSeverity, IncidentStatus } from "@prisma/client";
import { UnauthorizedError } from "../../utils/app-error.js";
import {
  acknowledgeIncident,
  addIncidentComment,
  assignIncident,
  getIncidentDetail,
  getIncidents,
  reopenIncident,
  resolveIncident,
} from "./incidents.service.js";

export const listIncidentsHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const query = (req.validated?.query ?? req.query) as {
    projectId?: string;
    status?: IncidentStatus;
    severity?: AlertSeverity;
    assigneeId?: string;
    page: number;
    limit: number;
  };
  const result = await getIncidents({ userId: req.auth.userId, ...query });
  res.status(200).json({ data: result });
};

export const getIncidentDetailHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { id } = (req.validated?.params ?? req.params) as { id: string };
  const incident = await getIncidentDetail(id, req.auth.userId);
  res.status(200).json({ data: incident });
};

export const acknowledgeIncidentHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { id } = (req.validated?.params ?? req.params) as { id: string };
  const incident = await acknowledgeIncident(id, req.auth.userId);
  res.status(200).json({ data: incident });
};

export const resolveIncidentHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { id } = (req.validated?.params ?? req.params) as { id: string };
  const incident = await resolveIncident(id, req.auth.userId);
  res.status(200).json({ data: incident });
};

export const reopenIncidentHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { id } = (req.validated?.params ?? req.params) as { id: string };
  const incident = await reopenIncident(id, req.auth.userId);
  res.status(200).json({ data: incident });
};

export const assignIncidentHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { id } = (req.validated?.params ?? req.params) as { id: string };
  const { assigneeId } = (req.validated?.body ?? req.body) as { assigneeId: string | null };
  const incident = await assignIncident(id, req.auth.userId, assigneeId);
  res.status(200).json({ data: incident });
};

export const addIncidentCommentHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { id } = (req.validated?.params ?? req.params) as { id: string };
  const { message } = (req.validated?.body ?? req.body) as { message: string };
  const entry = await addIncidentComment(id, req.auth.userId, message);
  res.status(201).json({ data: entry });
};
