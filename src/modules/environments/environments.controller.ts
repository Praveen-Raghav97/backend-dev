import type { Request, Response } from "express";
import { getRequestMeta, getRouteParam } from "../../utils/request-meta.js";
import { environmentsService } from "./environments.service.js";
import type {
  CreateEnvironmentInput,
  UpdateEnvironmentInput,
} from "./environments.types.js";

export const listEnvironments = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const environments = await environmentsService.list(
    req.projectContext!.projectId,
  );

  res.status(200).json({
    success: true,
    data: environments,
  });
};

export const createEnvironment = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as CreateEnvironmentInput;
  const environment = await environmentsService.create(
    req.projectContext!.projectId,
    req.projectContext!.organizationId,
    req.auth!.userId,
    input,
    getRequestMeta(req),
  );

  res.status(201).json({
    success: true,
    data: environment,
  });
};

export const updateEnvironment = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as UpdateEnvironmentInput;
  const environment = await environmentsService.update(
    req.projectContext!.projectId,
    getRouteParam(req, "environmentId"),
    req.projectContext!.organizationId,
    req.auth!.userId,
    input,
    getRequestMeta(req),
  );

  res.status(200).json({
    success: true,
    data: environment,
  });
};

export const deleteEnvironment = async (
  req: Request,
  res: Response,
): Promise<void> => {
  await environmentsService.remove(
    req.projectContext!.projectId,
    getRouteParam(req, "environmentId"),
    req.projectContext!.organizationId,
    req.auth!.userId,
    getRequestMeta(req),
  );

  res.status(200).json({
    success: true,
    message: "Environment deleted successfully",
  });
};
