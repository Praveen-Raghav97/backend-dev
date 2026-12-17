import { Router } from "express";
import {
  requireAuth,
  requireProjectAccess,
} from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.js";
import {
  createEnvironment,
  deleteEnvironment,
  listEnvironments,
  updateEnvironment,
} from "./environments.controller.js";
import {
  createEnvironmentSchema,
  environmentParamsSchema,
  projectEnvParamsSchema,
  updateEnvironmentSchema,
} from "./environments.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get(
  "/",
  validate({ params: projectEnvParamsSchema }),
  requireProjectAccess(),
  listEnvironments,
);
router.post(
  "/",
  validate({ params: projectEnvParamsSchema, body: createEnvironmentSchema }),
  requireProjectAccess(["OWNER", "ADMIN", "DEVELOPER"]),
  createEnvironment,
);
router.patch(
  "/:environmentId",
  validate({ params: environmentParamsSchema, body: updateEnvironmentSchema }),
  requireProjectAccess(["OWNER", "ADMIN", "DEVELOPER"]),
  updateEnvironment,
);
router.delete(
  "/:environmentId",
  validate({ params: environmentParamsSchema }),
  requireProjectAccess(["OWNER", "ADMIN"]),
  deleteEnvironment,
);

export default router;
