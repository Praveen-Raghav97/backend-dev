import type { RequestHandler } from "express";
import type { EventLevel, IssueStatus } from "@prisma/client";
import { UnauthorizedError } from "../../utils/app-error.js";
import { changeIssueStatus, getIssueDetail, getIssues } from "./issues.service.js";

export const listIssuesHandler: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new UnauthorizedError();
  }

  const query = (req.validated?.query ?? req.query) as {
    projectId?: string;
    environmentId?: string;
    status?: IssueStatus;
    level?: EventLevel;
    q?: string;
    page: number;
    limit: number;
  };

  const result = await getIssues({
    userId: req.auth.userId,
    ...query,
  });

  res.status(200).json({ data: result });
};

export const getIssueDetailHandler: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new UnauthorizedError();
  }

  const { id } = (req.validated?.params ?? req.params) as { id: string };
  const issue = await getIssueDetail(id, req.auth.userId);

  res.status(200).json({ data: issue });
};

export const updateIssueStatusHandler: RequestHandler = async (req, res) => {
  if (!req.auth) {
    throw new UnauthorizedError();
  }

  const { id } = (req.validated?.params ?? req.params) as { id: string };
  const { status } = (req.validated?.body ?? req.body) as { status: IssueStatus };
  const updated = await changeIssueStatus(id, req.auth.userId, status);

  res.status(200).json({ data: updated });
};
