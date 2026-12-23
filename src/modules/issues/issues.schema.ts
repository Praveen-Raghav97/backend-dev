import { z } from "zod";

export const listIssuesSchema = {
  query: z.object({
    projectId: z.string().uuid().optional(),
    environmentId: z.string().uuid().optional(),
    status: z.enum(["OPEN", "RESOLVED", "IGNORED"]).optional(),
    level: z.enum(["DEBUG", "INFO", "WARNING", "ERROR", "FATAL"]).optional(),
    q: z.string().trim().min(1).max(200).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export const issueIdParamSchema = {
  params: z.object({
    id: z.string().uuid(),
  }),
};

export const updateIssueStatusSchema = {
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z.object({
    status: z.enum(["OPEN", "RESOLVED", "IGNORED"]),
  }),
};
