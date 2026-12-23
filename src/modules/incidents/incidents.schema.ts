import { z } from "zod";

export const listIncidentsSchema = {
  query: z.object({
    projectId: z.string().uuid().optional(),
    status: z.enum(["TRIGGERED", "ACKNOWLEDGED", "RESOLVED"]).optional(),
    severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
    assigneeId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export const incidentIdParamSchema = {
  params: z.object({
    id: z.string().uuid(),
  }),
};

export const assignIncidentSchema = {
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z.object({
    assigneeId: z.string().uuid().nullable(),
  }),
};

export const addIncidentCommentSchema = {
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z.object({
    message: z.string().trim().min(1).max(2000),
  }),
};
