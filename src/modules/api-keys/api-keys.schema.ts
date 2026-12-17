import { z } from "zod";

export const projectKeyParamsSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
});

export const apiKeyParamsSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
  keyId: z.string().uuid("Invalid API key ID"),
});

export const listApiKeysQuerySchema = z.object({
  includeRevoked: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export const createApiKeySchema = z.object({
  name: z.string().trim().min(2, "Key name must be at least 2 characters").max(80),
  type: z.enum(["INGESTION", "MANAGEMENT"]).default("INGESTION"),
  environmentId: z.string().uuid("Invalid environment ID").optional(),
  expiresAt: z.coerce
    .date()
    .refine((d) => d.getTime() > Date.now(), "expiresAt must be in the future")
    .optional(),
});
