import type { Request, Response } from "express";
import { getRequestMeta } from "../../utils/request-meta.js";
import { projectsService } from "./projects.service.js";
import type {
  CreateProjectInput,
  ListProjectsQuery,
  UpdateProjectInput,
} from "./projects.types.js";

export const listProjects = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = (req.validated?.query ?? {
    includeArchived: false,
    page: 1,
    limit: 25,
  }) as ListProjectsQuery;

  const result = await projectsService.list(req.auth!.userId, query);

  res.status(200).json({
    success: true,
    data: result.items,
    pagination: result.pagination,
  });
};

export const createProject = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as CreateProjectInput;
  const result = await projectsService.create(
    req.auth!.userId,
    input,
    getRequestMeta(req),
  );

  res.status(201).json({
    success: true,
    data: result,
  });
};

export const getProject = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const project = await projectsService.getById(
    req.projectContext!.projectId,
    req.orgContext!.role,
  );

  res.status(200).json({
    success: true,
    data: project,
  });
};

export const updateProject = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as UpdateProjectInput;
  const project = await projectsService.update(
    req.projectContext!.projectId,
    req.projectContext!.organizationId,
    req.auth!.userId,
    input,
    getRequestMeta(req),
  );

  res.status(200).json({
    success: true,
    data: project,
  });
};

export const deleteProject = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = (req.validated?.query ?? { hard: false }) as { hard: boolean };

  await projectsService.remove(
    req.projectContext!.projectId,
    req.projectContext!.organizationId,
    req.auth!.userId,
    req.orgContext!.role,
    query.hard,
    getRequestMeta(req),
  );

  res.status(200).json({
    success: true,
    message: query.hard ? "Project permanently deleted" : "Project archived",
  });
};
