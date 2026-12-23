import type { RequestHandler } from "express";
import { ingestEvent } from "./events.service.js";
import type { IngestEventInput } from "./events.types.js";
import { UnauthorizedError } from "../../utils/app-error.js";

export const ingestEventHandler: RequestHandler = async (req, res) => {
  if (!req.apiKeyContext) {
    throw new UnauthorizedError("Missing API key context");
  }

  const body = (req.validated?.body ?? req.body) as IngestEventInput;
  const result = await ingestEvent(req.apiKeyContext, body);

  res.status(result.deduplicated ? 200 : 202).json({
    status: "accepted",
    data: result,
  });
};
