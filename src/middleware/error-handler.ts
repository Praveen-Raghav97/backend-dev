import type { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const isMalformedJson =
    err instanceof SyntaxError &&
    "status" in err &&
    err.status === 400 &&
    "type" in err &&
    err.type === "entity.parse.failed";

  let statusCode = 500;
  let message = "Internal server error";
  let code = "INTERNAL_ERROR";
  let details: unknown;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = "Validation failed";
    code = "VALIDATION_ERROR";
    details = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
  } else if (isMalformedJson) {
    statusCode = 400;
    message = "Malformed JSON request body";
    code = "MALFORMED_JSON";
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      statusCode = 409;
      message = "Resource with the provided unique identifier already exists";
      code = "CONFLICT";
    } else if (err.code === "P2025") {
      statusCode = 404;
      message = "Requested resource was not found";
      code = "NOT_FOUND";
    } else if (err.code === "P2003") {
      statusCode = 400;
      message = "Invalid reference to a related resource";
      code = "INVALID_REFERENCE";
    } else if (err.code === "P2021" || err.code === "P2022") {
      statusCode = 503;
      message = "Database schema is not initialized or out of sync";
      code = "DATABASE_SCHEMA_ERROR";
    } else if (err.code === "P2023") {
      statusCode = 400;
      message = "Invalid identifier format";
      code = "INVALID_ID";
    }
  } else if (err instanceof Prisma.PrismaClientInitializationError) {
    statusCode = 503;
    message = "Database service is unavailable";
    code = "DATABASE_UNAVAILABLE";
  }

  if (statusCode >= 500) {
    req.log?.error({ err, requestId: req.requestId }, "Unhandled request error");
  } else {
    req.log?.warn({ err, statusCode, requestId: req.requestId }, "Request error");
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(req.requestId ? { requestId: req.requestId } : {}),
      ...(env.NODE_ENV === "development" && err instanceof Error
        ? { stack: err.stack }
        : {}),
    },
  });
};

export default errorHandler;
