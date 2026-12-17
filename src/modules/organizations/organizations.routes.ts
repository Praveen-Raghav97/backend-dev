import { Router } from "express";
import {
  requireAuth,
  requireOrgMembership,
  requireOrgRole,
} from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.js";
import {
  addMember,
  createOrganization,
  deleteOrganization,
  getOrganization,
  listMembers,
  listOrganizations,
  removeMember,
  updateMemberRole,
  updateOrganization,
} from "./organizations.controller.js";
import {
  addMemberSchema,
  createOrganizationSchema,
  orgMemberParamsSchema,
  orgParamsSchema,
  updateMemberRoleSchema,
  updateOrganizationSchema,
} from "./organizations.schema.js";

const router = Router();

router.use(requireAuth);

router.post("/", validate({ body: createOrganizationSchema }), createOrganization);
router.get("/", listOrganizations);

router.get(
  "/:orgId",
  validate({ params: orgParamsSchema }),
  requireOrgMembership("orgId"),
  getOrganization,
);
router.patch(
  "/:orgId",
  validate({ params: orgParamsSchema, body: updateOrganizationSchema }),
  requireOrgMembership("orgId"),
  requireOrgRole("OWNER", "ADMIN"),
  updateOrganization,
);
router.delete(
  "/:orgId",
  validate({ params: orgParamsSchema }),
  requireOrgMembership("orgId"),
  requireOrgRole("OWNER"),
  deleteOrganization,
);

router.get(
  "/:orgId/members",
  validate({ params: orgParamsSchema }),
  requireOrgMembership("orgId"),
  listMembers,
);
router.post(
  "/:orgId/members",
  validate({ params: orgParamsSchema, body: addMemberSchema }),
  requireOrgMembership("orgId"),
  requireOrgRole("OWNER", "ADMIN"),
  addMember,
);
router.patch(
  "/:orgId/members/:memberId",
  validate({ params: orgMemberParamsSchema, body: updateMemberRoleSchema }),
  requireOrgMembership("orgId"),
  requireOrgRole("OWNER", "ADMIN"),
  updateMemberRole,
);
router.delete(
  "/:orgId/members/:memberId",
  validate({ params: orgMemberParamsSchema }),
  requireOrgMembership("orgId"),
  removeMember,
);

export default router;
