import type { RequestHandler } from "express";
import { UnauthorizedError } from "../../utils/app-error.js";
import {
  createProjectAlertRule,
  deleteProjectAlertRule,
  getProjectAlertRules,
  updateProjectAlertRule,
} from "./alert-rules.service.js";

export const listAlertRulesHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { projectId } = (req.validated?.params ?? req.params) as { projectId: string };
  const rules = await getProjectAlertRules(projectId, req.auth.userId);
  res.status(200).json({ data: rules });
};

export const createAlertRuleHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { projectId } = (req.validated?.params ?? req.params) as { projectId: string };
  const body = (req.validated?.body ?? req.body) as Parameters<typeof createProjectAlertRule>[2];
  const rule = await createProjectAlertRule(projectId, req.auth.userId, body);
  res.status(201).json({ data: rule });
};

export const updateAlertRuleHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { projectId, ruleId } = (req.validated?.params ?? req.params) as {
    projectId: string;
    ruleId: string;
  };
  const body = (req.validated?.body ?? req.body) as Parameters<typeof updateProjectAlertRule>[3];
  const result = await updateProjectAlertRule(projectId, ruleId, req.auth.userId, body);
  res.status(200).json({ data: result });
};

export const deleteAlertRuleHandler: RequestHandler = async (req, res) => {
  if (!req.auth) throw new UnauthorizedError();
  const { projectId, ruleId } = (req.validated?.params ?? req.params) as {
    projectId: string;
    ruleId: string;
  };
  const result = await deleteProjectAlertRule(projectId, ruleId, req.auth.userId);
  res.status(200).json({ data: result });
};
