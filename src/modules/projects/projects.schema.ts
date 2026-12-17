import { z } from "zod";

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug must be at least 2 characters")
  .max(64, "Slug must be at most 64 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain only lowercase letters, numbers, and hyphens");

export const projectParamsSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
});

export const listProjectsQuerySchema = z.object({
  organizationId: z.string().uuid("Invalid organization ID").optional(),
  search: z.string().trim().max(100).optional(),
  includeArchived: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const createProjectSchema = z.object({
  organizationId: z.string().uuid("Invalid organization ID"),
  name: z.string().trim().min(2, "Project name must be at least 2 characters").max(100),
  slug: slugSchema.optional(),
  platform: z.string().trim().min(1).max(50).default("nodejs"),
  description: z.string().trim().max(500).optional(),
});

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    slug: slugSchema.optional(),
    platform: z.string().trim().min(1).max(50).optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.slug !== undefined ||
      data.platform !== undefined ||
      data.description !== undefined,
    { message: "At least one field must be provided for update" },
  );

export const deleteProjectQuerySchema = z.object({
  hard: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});
