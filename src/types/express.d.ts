import type { OrganizationRole } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      auth?: {
        userId: string;
        email: string;
        name: string;
      };
      orgContext?: {
        organizationId: string;
        memberId: string;
        role: OrganizationRole;
      };
      projectContext?: {
        projectId: string;
        organizationId: string;
      };
      validated?: {
        body?: unknown;
        params?: unknown;
        query?: unknown;
      };
    }
  }
}

export {};
