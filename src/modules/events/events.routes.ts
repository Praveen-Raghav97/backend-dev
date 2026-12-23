import { Router } from "express";
import { requireIngestionKey } from "../../middleware/api-key.middleware.js";
import { validate } from "../../middleware/validate.js";
import { ingestEventHandler } from "./events.controller.js";
import { ingestEventSchema } from "./events.schema.js";

const router = Router();

router.post("/", requireIngestionKey, validate(ingestEventSchema), ingestEventHandler);

export default router;
