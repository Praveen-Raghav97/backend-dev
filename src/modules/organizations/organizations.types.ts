import type { OrganizationRole } from "@prisma/client";

export interface CreateOrganizationInput {
  name: string;
  slug?: string;
}

export interface UpdateOrganizationInput {
  name?: string;
  slug?: string;
}

export interface AddMemberInput {
  email: string;
  role: OrganizationRole;
}

export interface UpdateMemberRoleInput {
  role: OrganizationRole;
}
