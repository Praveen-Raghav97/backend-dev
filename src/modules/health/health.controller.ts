/** @format */

import type { Request, Response } from "express";
import { getHealthStatus, getReadinessStatus } from "./health.service.js";

const getHealth = (_req: Request, res: Response): void => {
  res.status(200).json(getHealthStatus());
};

const getReadiness = async (_req: Request, res: Response): Promise<void> => {
  const readiness = await getReadinessStatus();
  const statusCode = readiness.status === "ready" ? 200 : 503;
  res.status(statusCode).json(readiness);
};

export { getHealth, getReadiness };
