import { z } from "zod";

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug must be at least 2 characters")
  .max(64, "Slug must be at most 64 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain only lowercase letters, numbers, and hyphens");

export const orgParamsSchema = z.object({
  orgId: z.string().uuid("Invalid organization ID"),
});

export const orgMemberParamsSchema = z.object({
  orgId: z.string().uuid("Invalid organization ID"),
  memberId: z.string().uuid("Invalid member ID"),
});

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Organization name must be at least 2 characters").max(100),
  slug: slugSchema.optional(),
});

export const updateOrganizationSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    slug: slugSchema.optional(),
  })
  .refine((data) => data.name !== undefined || data.slug !== undefined, {
    message: "At least one field (name or slug) must be provided",
  });

export const organizationRoleSchema = z.enum([
  "OWNER",
  "ADMIN",
  "DEVELOPER",
  "VIEWER",
]);

export const addMemberSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  role: organizationRoleSchema.default("DEVELOPER"),
});

export const updateMemberRoleSchema = z.object({
  role: organizationRoleSchema,
});
