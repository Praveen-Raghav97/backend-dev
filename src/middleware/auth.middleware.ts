import type { RequestHandler } from "express";
import type { OrganizationRole } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { verifyAccessToken } from "../lib/jwt.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../utils/app-error.js";

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next(new UnauthorizedError("Missing or invalid Authorization header"));
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    next(new UnauthorizedError("Missing access token"));
    return;
  }

  const payload = verifyAccessToken(token);

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, name: true, isActive: true },
  });

  if (!user || !user.isActive) {
    next(new UnauthorizedError("Account is inactive or no longer exists"));
    return;
  }

  req.auth = {
    userId: user.id,
    email: user.email,
    name: user.name,
  };

  next();
};

export function requireOrgMembership(paramName = "orgId"): RequestHandler {
  return async (req, _res, next) => {
    if (!req.auth) {
      next(new UnauthorizedError());
      return;
    }

    const organizationId =
      req.params[paramName] ??
      (typeof req.body?.organizationId === "string" ? req.body.organizationId : undefined) ??
      (typeof req.query?.organizationId === "string" ? req.query.organizationId : undefined) ??
      req.header("x-organization-id");

    if (!organizationId || typeof organizationId !== "string") {
      next(new BadRequestError("organizationId is required"));
      return;
    }

    const membership = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: req.auth.userId,
        },
      },
      select: {
        id: true,
        organizationId: true,
        role: true,
      },
    });

    if (!membership) {
      next(new ForbiddenError("You do not have access to this organization"));
      return;
    }

    req.orgContext = {
      organizationId: membership.organizationId,
      memberId: membership.id,
      role: membership.role,
    };

    next();
  };
}

export function requireOrgRole(...allowedRoles: OrganizationRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.orgContext) {
      next(new ForbiddenError("Organization context is missing"));
      return;
    }

    if (!allowedRoles.includes(req.orgContext.role)) {
      next(
        new ForbiddenError(
          `Requires one of the following roles: ${allowedRoles.join(", ")}`,
        ),
      );
      return;
    }

    next();
  };
}

export function requireProjectAccess(
  allowedRoles?: OrganizationRole[],
): RequestHandler {
  return async (req, _res, next) => {
    if (!req.auth) {
      next(new UnauthorizedError());
      return;
    }

    const projectId = req.params.projectId;
    if (!projectId || typeof projectId !== "string") {
      next(new BadRequestError("projectId parameter is required"));
      return;
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        organizationId: true,
        archivedAt: true,
      },
    });

    if (!project) {
      next(new NotFoundError("Project not found"));
      return;
    }

    const membership = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: project.organizationId,
          userId: req.auth.userId,
        },
      },
      select: {
        id: true,
        organizationId: true,
        role: true,
      },
    });

    if (!membership) {
      next(new ForbiddenError("You do not have access to this project"));
      return;
    }

    if (allowedRoles && !allowedRoles.includes(membership.role)) {
      next(
        new ForbiddenError(
          `Requires one of the following roles: ${allowedRoles.join(", ")}`,
        ),
      );
      return;
    }

    req.orgContext = {
      organizationId: membership.organizationId,
      memberId: membership.id,
      role: membership.role,
    };
    req.projectContext = {
      projectId: project.id,
      organizationId: project.organizationId,
    };

    next();
  };
}
