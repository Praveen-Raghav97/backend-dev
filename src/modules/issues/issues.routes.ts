import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.js";
import {
  getIssueDetailHandler,
  listIssuesHandler,
  updateIssueStatusHandler,
} from "./issues.controller.js";
import {
  issueIdParamSchema,
  listIssuesSchema,
  updateIssueStatusSchema,
} from "./issues.schema.js";

const router = Router();

router.use(requireAuth);

router.get("/", validate(listIssuesSchema), listIssuesHandler);
router.get("/:id", validate(issueIdParamSchema), getIssueDetailHandler);
router.patch("/:id/status", validate(updateIssueStatusSchema), updateIssueStatusHandler);

export default router;
