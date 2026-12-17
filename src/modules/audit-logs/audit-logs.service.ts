import type { Prisma, PrismaClient } from "@prisma/client";
import { auditLogsRepository } from "./audit-logs.repository.js";
import type {
  ListAuditLogsQuery,
  RecordAuditLogInput,
} from "./audit-logs.types.js";

type DbClient = PrismaClient | Prisma.TransactionClient;

export const auditLogsService = {
  async record(input: RecordAuditLogInput, db?: DbClient) {
    return auditLogsRepository.create(input, db);
  },

  async listForOrganization(organizationId: string, query: ListAuditLogsQuery) {
    const { items, total } = await auditLogsRepository.findManyByOrganization(
      organizationId,
      query,
    );

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },
};
