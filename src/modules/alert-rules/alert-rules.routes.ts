import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.js";
import {
  createAlertRuleHandler,
  deleteAlertRuleHandler,
  listAlertRulesHandler,
  updateAlertRuleHandler,
} from "./alert-rules.controller.js";
import {
  alertRuleIdParamSchema,
  createAlertRuleSchema,
  projectIdParamSchema,
  updateAlertRuleSchema,
} from "./alert-rules.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", validate(projectIdParamSchema), listAlertRulesHandler);
router.post("/", validate(createAlertRuleSchema), createAlertRuleHandler);
router.patch("/:ruleId", validate(updateAlertRuleSchema), updateAlertRuleHandler);
router.delete("/:ruleId", validate(alertRuleIdParamSchema), deleteAlertRuleHandler);

export default router;
