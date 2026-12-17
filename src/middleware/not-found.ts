import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";


const notFound: RequestHandler = (req, _res, next) => {
  next(
    new AppError(
      404,
      `Route ${req.method} ${req.path} not found`,
    ),
  );
};

export default notFound;