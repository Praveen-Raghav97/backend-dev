import type { RequestHandler } from "express";
import { prisma } from "../lib/prisma.js";
import { hashToken } from "../lib/crypto.js";
import { ForbiddenError, UnauthorizedError } from "../utils/app-error.js";

function extractApiKey(req: Parameters<RequestHandler>[0]): string | null {
  const headerKey = req.header("x-pulseops-key");
  if (headerKey && headerKey.trim()) {
    return headerKey.trim();
  }

  const authHeader = req.headers.authorization;
  if (authHeader) {
    if (authHeader.startsWith("ApiKey ")) {
      return authHeader.slice("ApiKey ".length).trim() || null;
    }
    if (authHeader.startsWith("Bearer pk_")) {
      return authHeader.slice("Bearer ".length).trim() || null;
    }
  }

  return null;
}

export const requireIngestionKey: RequestHandler = async (req, _res, next) => {
  const rawKey = extractApiKey(req);
  if (!rawKey) {
    next(new UnauthorizedError("Missing ingestion API key"));
    return;
  }

  const keyHash = hashToken(rawKey);
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
    select: {
      id: true,
      projectId: true,
      environmentId: true,
      type: true,
      revokedAt: true,
      expiresAt: true,
      project: {
        select: {
          organizationId: true,
          archivedAt: true,
        },
      },
    },
  });

  if (!apiKey || apiKey.revokedAt) {
    next(new UnauthorizedError("Invalid or revoked API key"));
    return;
  }

  if (apiKey.expiresAt && apiKey.expiresAt <= new Date()) {
    next(new UnauthorizedError("API key has expired"));
    return;
  }

  if (apiKey.type !== "INGESTION") {
    next(new ForbiddenError("API key does not have ingestion permissions"));
    return;
  }

  if (apiKey.project.archivedAt) {
    next(new ForbiddenError("Project is archived"));
    return;
  }

  req.apiKeyContext = {
    apiKeyId: apiKey.id,
    projectId: apiKey.projectId,
    environmentId: apiKey.environmentId,
    organizationId: apiKey.project.organizationId,
  };

  // Update lastUsedAt asynchronously without blocking ingestion latency
  void prisma.apiKey
    .update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {});

  next();
};
