import type { Request, Response } from "express";
import { getRequestMeta, getRouteParam } from "../../utils/request-meta.js";
import { apiKeysService } from "./api-keys.service.js";
import type { CreateApiKeyInput, ListApiKeysQuery } from "./api-keys.types.js";

export const listApiKeys = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = (req.validated?.query ?? {
    includeRevoked: false,
  }) as ListApiKeysQuery;

  const keys = await apiKeysService.list(
    req.projectContext!.projectId,
    query.includeRevoked,
  );

  res.status(200).json({
    success: true,
    data: keys,
  });
};

export const createApiKey = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as CreateApiKeyInput;
  const created = await apiKeysService.create(
    req.projectContext!.projectId,
    req.projectContext!.organizationId,
    req.auth!.userId,
    req.orgContext!.role,
    input,
    getRequestMeta(req),
  );

  res.status(201).json({
    success: true,
    data: created,
  });
};

export const rotateApiKey = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const rotated = await apiKeysService.rotate(
    req.projectContext!.projectId,
    getRouteParam(req, "keyId"),
    req.projectContext!.organizationId,
    req.auth!.userId,
    req.orgContext!.role,
    getRequestMeta(req),
  );

  res.status(200).json({
    success: true,
    data: rotated,
  });
};

export const revokeApiKey = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const revoked = await apiKeysService.revoke(
    req.projectContext!.projectId,
    getRouteParam(req, "keyId"),
    req.projectContext!.organizationId,
    req.auth!.userId,
    req.orgContext!.role,
    getRequestMeta(req),
  );

  res.status(200).json({
    success: true,
    data: revoked,
  });
};
