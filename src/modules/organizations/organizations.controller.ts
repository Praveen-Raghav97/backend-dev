import type { Request, Response } from "express";
import { getRequestMeta, getRouteParam } from "../../utils/request-meta.js";
import { organizationsService } from "./organizations.service.js";
import type {
  AddMemberInput,
  CreateOrganizationInput,
  UpdateMemberRoleInput,
  UpdateOrganizationInput,
} from "./organizations.types.js";

export const createOrganization = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as CreateOrganizationInput;
  const org = await organizationsService.create(
    req.auth!.userId,
    input,
    getRequestMeta(req),
  );

  res.status(201).json({
    success: true,
    data: org,
  });
};

export const listOrganizations = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const orgs = await organizationsService.listForUser(req.auth!.userId);

  res.status(200).json({
    success: true,
    data: orgs,
  });
};

export const getOrganization = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const org = await organizationsService.getById(
    req.orgContext!.organizationId,
    req.orgContext!.role,
  );

  res.status(200).json({
    success: true,
    data: org,
  });
};

export const updateOrganization = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as UpdateOrganizationInput;
  const org = await organizationsService.update(
    req.orgContext!.organizationId,
    req.auth!.userId,
    req.orgContext!.role,
    input,
    getRequestMeta(req),
  );

  res.status(200).json({
    success: true,
    data: org,
  });
};

export const deleteOrganization = async (
  req: Request,
  res: Response,
): Promise<void> => {
  await organizationsService.delete(req.orgContext!.organizationId);

  res.status(200).json({
    success: true,
    message: "Organization deleted successfully",
  });
};

export const listMembers = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const members = await organizationsService.listMembers(
    req.orgContext!.organizationId,
  );

  res.status(200).json({
    success: true,
    data: members,
  });
};

export const addMember = async (req: Request, res: Response): Promise<void> => {
  const input = req.body as AddMemberInput;
  const member = await organizationsService.addMember(
    req.orgContext!.organizationId,
    req.auth!.userId,
    req.orgContext!.role,
    input,
    getRequestMeta(req),
  );

  res.status(201).json({
    success: true,
    data: member,
  });
};

export const updateMemberRole = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = req.body as UpdateMemberRoleInput;
  const member = await organizationsService.updateMemberRole(
    req.orgContext!.organizationId,
    getRouteParam(req, "memberId"),
    req.auth!.userId,
    req.orgContext!.role,
    input,
    getRequestMeta(req),
  );

  res.status(200).json({
    success: true,
    data: member,
  });
};

export const removeMember = async (
  req: Request,
  res: Response,
): Promise<void> => {
  await organizationsService.removeMember(
    req.orgContext!.organizationId,
    getRouteParam(req, "memberId"),
    req.auth!.userId,
    req.orgContext!.role,
    getRequestMeta(req),
  );

  res.status(200).json({
    success: true,
    message: "Member removed successfully",
  });
};
