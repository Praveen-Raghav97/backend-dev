import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.js";
import {
  acknowledgeIncidentHandler,
  addIncidentCommentHandler,
  assignIncidentHandler,
  getIncidentDetailHandler,
  listIncidentsHandler,
  reopenIncidentHandler,
  resolveIncidentHandler,
} from "./incidents.controller.js";
import {
  addIncidentCommentSchema,
  assignIncidentSchema,
  incidentIdParamSchema,
  listIncidentsSchema,
} from "./incidents.schema.js";

const router = Router();

router.use(requireAuth);

router.get("/", validate(listIncidentsSchema), listIncidentsHandler);
router.get("/:id", validate(incidentIdParamSchema), getIncidentDetailHandler);
router.post("/:id/acknowledge", validate(incidentIdParamSchema), acknowledgeIncidentHandler);
router.post("/:id/resolve", validate(incidentIdParamSchema), resolveIncidentHandler);
router.post("/:id/reopen", validate(incidentIdParamSchema), reopenIncidentHandler);
router.patch("/:id/assign", validate(assignIncidentSchema), assignIncidentHandler);
router.post("/:id/comments", validate(addIncidentCommentSchema), addIncidentCommentHandler);

export default router;
