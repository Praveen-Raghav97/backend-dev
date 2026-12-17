import type { Request, Response } from "express";
import { auditLogsService } from "./audit-logs.service.js";
import type { ListAuditLogsQuery } from "./audit-logs.types.js";

export const getOrganizationAuditLogs = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const organizationId = req.orgContext!.organizationId;
  const query = (req.validated?.query ?? { page: 1, limit: 25 }) as ListAuditLogsQuery;

  const result = await auditLogsService.listForOrganization(
    organizationId,
    query,
  );

  res.status(200).json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
};
