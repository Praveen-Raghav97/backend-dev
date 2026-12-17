import { z } from "zod";

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug must be at least 2 characters")
  .max(64, "Slug must be at most 64 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain only lowercase letters, numbers, and hyphens");

export const projectEnvParamsSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
});

export const environmentParamsSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
  environmentId: z.string().uuid("Invalid environment ID"),
});

export const environmentTypeSchema = z.enum([
  "DEVELOPMENT",
  "STAGING",
  "PRODUCTION",
  "CUSTOM",
]);

export const createEnvironmentSchema = z.object({
  name: z.string().trim().min(2, "Environment name must be at least 2 characters").max(64),
  slug: slugSchema.optional(),
  type: environmentTypeSchema.default("CUSTOM"),
  isDefault: z.boolean().default(false),
});

export const updateEnvironmentSchema = z
  .object({
    name: z.string().trim().min(2).max(64).optional(),
    slug: slugSchema.optional(),
    type: environmentTypeSchema.optional(),
    isDefault: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.slug !== undefined ||
      data.type !== undefined ||
      data.isDefault !== undefined,
    { message: "At least one field must be provided for update" },
  );
