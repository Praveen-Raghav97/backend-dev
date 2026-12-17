import { z } from "zod";

export const orgAuditParamsSchema = z.object({
  orgId: z.string().uuid("Invalid organization ID"),
});

export const listAuditLogsQuerySchema = z.object({
  action: z.string().trim().min(1).max(100).optional(),
  resourceType: z.string().trim().min(1).max(100).optional(),
  actorUserId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
