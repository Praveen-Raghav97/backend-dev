import { z } from "zod";

export const projectIdParamSchema = {
  params: z.object({
    projectId: z.string().uuid(),
  }),
};

export const alertRuleIdParamSchema = {
  params: z.object({
    projectId: z.string().uuid(),
    ruleId: z.string().uuid(),
  }),
};

export const createAlertRuleSchema = {
  params: z.object({
    projectId: z.string().uuid(),
  }),
  body: z.object({
    name: z.string().trim().min(1).max(120),
    environmentId: z.string().uuid().optional().nullable(),
    isActive: z.boolean().default(true),
    minEvents: z.number().int().min(1).max(100000).default(5),
    windowMinutes: z.number().int().min(1).max(1440).default(5),
    cooldownMinutes: z.number().int().min(1).max(1440).default(15),
    severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("HIGH"),
    levelFilter: z.enum(["DEBUG", "INFO", "WARNING", "ERROR", "FATAL"]).optional().nullable(),
  }),
};

export const updateAlertRuleSchema = {
  params: z.object({
    projectId: z.string().uuid(),
    ruleId: z.string().uuid(),
  }),
  body: z.object({
    name: z.string().trim().min(1).max(120).optional(),
    isActive: z.boolean().optional(),
    minEvents: z.number().int().min(1).max(100000).optional(),
    windowMinutes: z.number().int().min(1).max(1440).optional(),
    cooldownMinutes: z.number().int().min(1).max(1440).optional(),
    severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
    levelFilter: z.enum(["DEBUG", "INFO", "WARNING", "ERROR", "FATAL"]).optional().nullable(),
  }),
};
