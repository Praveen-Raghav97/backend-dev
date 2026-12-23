/** @format */

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import errorHandler from "./middleware/error-handler.js";
import notFound from "./middleware/not-found.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import alertRulesRoutes from "./modules/alert-rules/alert-rules.routes.js";
import apiKeysRoutes from "./modules/api-keys/api-keys.routes.js";
import auditLogsRoutes from "./modules/audit-logs/audit-logs.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import environmentsRoutes from "./modules/environments/environments.routes.js";
import eventsRoutes from "./modules/events/events.routes.js";
import healthRoutes from "./modules/health/health.routes.js";
import incidentsRoutes from "./modules/incidents/incidents.routes.js";
import issuesRoutes from "./modules/issues/issues.routes.js";
import organizationsRoutes from "./modules/organizations/organizations.routes.js";
import projectsRoutes from "./modules/projects/projects.routes.js";

const app = express();

app.disable("x-powered-by");

// Request correlation & security middleware
app.use(requestIdMiddleware);
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }),
);
app.use(cookieParser());

// Request parsing and structured logging (redacting credentials)
app.use(express.json({ limit: "1mb" }));
app.use(
  pinoHttp({
    level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "res.headers['set-cookie']",
      ],
      censor: "[REDACTED]",
    },
    customProps: (req) => ({
      requestId: req.requestId,
    }),
    ...(env.NODE_ENV === "development"
      ? {
          transport: {
            targets: [
              {
                target: "pino-pretty",
                options: {
                  destination: 1,
                  colorize: true,
                },
                level: env.LOG_LEVEL,
              },
              {
                target: "pino/file",
                options: {
                  destination: "./logs/app.log",
                  mkdir: true,
                },
                level: env.LOG_LEVEL,
              },
            ],
          },
        }
      : {}),
  }),
);

// Feature routes
app.use("/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/organizations", organizationsRoutes);
app.use("/api/organizations/:orgId/audit-logs", auditLogsRoutes);
app.use("/api/projects", projectsRoutes);
app.use("/api/projects/:projectId/environments", environmentsRoutes);
app.use("/api/projects/:projectId/api-keys", apiKeysRoutes);
app.use("/api/projects/:projectId/alert-rules", alertRulesRoutes);
app.use("/api/v1/events", eventsRoutes);
app.use("/api/issues", issuesRoutes);
app.use("/api/incidents", incidentsRoutes);

// Centralized 404 handler — must come after all routes
app.use(notFound);

// Centralized error handler — must be last
app.use(errorHandler);

export default app;
