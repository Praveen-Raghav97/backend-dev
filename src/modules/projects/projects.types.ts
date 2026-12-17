export interface CreateProjectInput {
  organizationId: string;
  name: string;
  slug?: string;
  platform: string;
  description?: string;
}

export interface UpdateProjectInput {
  name?: string;
  slug?: string;
  platform?: string;
  description?: string | null;
}

export interface ListProjectsQuery {
  organizationId?: string;
  search?: string;
  includeArchived: boolean;
  page: number;
  limit: number;
}
