import { Router } from "express";
import {
  requireAuth,
  requireOrgMembership,
  requireOrgRole,
  requireProjectAccess,
} from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.js";
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "./projects.controller.js";
import {
  createProjectSchema,
  deleteProjectQuerySchema,
  listProjectsQuerySchema,
  projectParamsSchema,
  updateProjectSchema,
} from "./projects.schema.js";

const router = Router();

router.use(requireAuth);

router.get("/", validate({ query: listProjectsQuerySchema }), listProjects);
router.post(
  "/",
  validate({ body: createProjectSchema }),
  requireOrgMembership(),
  requireOrgRole("OWNER", "ADMIN", "DEVELOPER"),
  createProject,
);

router.get(
  "/:projectId",
  validate({ params: projectParamsSchema }),
  requireProjectAccess(),
  getProject,
);
router.patch(
  "/:projectId",
  validate({ params: projectParamsSchema, body: updateProjectSchema }),
  requireProjectAccess(["OWNER", "ADMIN", "DEVELOPER"]),
  updateProject,
);
router.delete(
  "/:projectId",
  validate({ params: projectParamsSchema, query: deleteProjectQuerySchema }),
  requireProjectAccess(["OWNER", "ADMIN"]),
  deleteProject,
);

export default router;
