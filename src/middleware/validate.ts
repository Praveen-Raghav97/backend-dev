import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { BadRequestError } from "../utils/app-error.js";

export interface ValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    const errors: Array<{ location: string; path: string; message: string }> = [];
    req.validated = {};

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            location: "params",
            path: issue.path.join("."),
            message: issue.message,
          });
        }
      } else {
        req.validated.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            location: "query",
            path: issue.path.join("."),
            message: issue.message,
          });
        }
      } else {
        req.validated.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            location: "body",
            path: issue.path.join("."),
            message: issue.message,
          });
        }
      } else {
        req.body = result.data;
        req.validated.body = result.data;
      }
    }

    if (errors.length > 0) {
      next(new BadRequestError("Validation failed", errors, "VALIDATION_ERROR"));
      return;
    }

    next();
  };
}
