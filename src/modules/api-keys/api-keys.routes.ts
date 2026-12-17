import { Router } from "express";
import {
  requireAuth,
  requireProjectAccess,
} from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.js";
import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
  rotateApiKey,
} from "./api-keys.controller.js";
import {
  apiKeyParamsSchema,
  createApiKeySchema,
  listApiKeysQuerySchema,
  projectKeyParamsSchema,
} from "./api-keys.schema.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get(
  "/",
  validate({ params: projectKeyParamsSchema, query: listApiKeysQuerySchema }),
  requireProjectAccess(),
  listApiKeys,
);
router.post(
  "/",
  validate({ params: projectKeyParamsSchema, body: createApiKeySchema }),
  requireProjectAccess(["OWNER", "ADMIN", "DEVELOPER"]),
  createApiKey,
);
router.post(
  "/:keyId/rotate",
  validate({ params: apiKeyParamsSchema }),
  requireProjectAccess(["OWNER", "ADMIN", "DEVELOPER"]),
  rotateApiKey,
);
router.post(
  "/:keyId/revoke",
  validate({ params: apiKeyParamsSchema }),
  requireProjectAccess(["OWNER", "ADMIN", "DEVELOPER"]),
  revokeApiKey,
);
router.delete(
  "/:keyId",
  validate({ params: apiKeyParamsSchema }),
  requireProjectAccess(["OWNER", "ADMIN", "DEVELOPER"]),
  revokeApiKey,
);

export default router;
