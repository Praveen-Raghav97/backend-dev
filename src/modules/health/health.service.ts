/** @format */

import { checkDatabaseConnection } from "../../lib/prisma.js";

const getHealthStatus = () => {
  return {
    status: "ok",
    service: "pulseops-api",
    timestamp: new Date().toISOString(),
  };
};

const getReadinessStatus = async () => {
  const dbHealthy = await checkDatabaseConnection();
  return {
    status: dbHealthy ? "ready" : "degraded",
    service: "pulseops-api",
    checks: {
      database: dbHealthy ? "up" : "down",
    },
    timestamp: new Date().toISOString(),
  };
};

export { getHealthStatus, getReadinessStatus };
