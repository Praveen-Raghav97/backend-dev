import { Router } from "express";
import {
  requireAuth,
  requireOrgMembership,
  requireOrgRole,
} from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.js";
import { getOrganizationAuditLogs } from "./audit-logs.controller.js";
import {
  listAuditLogsQuerySchema,
  orgAuditParamsSchema,
} from "./audit-logs.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);
router.use(validate({ params: orgAuditParamsSchema }));
router.use(requireOrgMembership("orgId"));

router.get(
  "/",
  requireOrgRole("OWNER", "ADMIN"),
  validate({ query: listAuditLogsQuerySchema }),
  getOrganizationAuditLogs,
);

export default router;
