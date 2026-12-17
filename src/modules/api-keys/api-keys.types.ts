import type { ApiKeyType } from "@prisma/client";

export interface CreateApiKeyInput {
  name: string;
  type: ApiKeyType;
  environmentId?: string;
  expiresAt?: Date;
}

export interface ListApiKeysQuery {
  includeRevoked: boolean;
}
