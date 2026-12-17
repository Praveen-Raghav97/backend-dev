import type { EnvironmentType } from "@prisma/client";

export interface CreateEnvironmentInput {
  name: string;
  slug?: string;
  type: EnvironmentType;
  isDefault: boolean;
}

export interface UpdateEnvironmentInput {
  name?: string;
  slug?: string;
  type?: EnvironmentType;
  isDefault?: boolean;
}
