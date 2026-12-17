import type { Prisma } from "@prisma/client";

export interface RecordAuditLogInput {
  organizationId: string;
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface ListAuditLogsQuery {
  action?: string;
  resourceType?: string;
  actorUserId?: string;
  page: number;
  limit: number;
}
