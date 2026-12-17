import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { authRateLimiter } from "../../middleware/rate-limiter.js";
import { validate } from "../../middleware/validate.js";
import {
  changePassword,
  getMe,
  login,
  logout,
  refresh,
  register,
  updateProfile,
} from "./auth.controller.js";
import {
  changePasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  updateProfileSchema,
} from "./auth.schema.js";

const router = Router();

router.post(
  "/register",
  authRateLimiter,
  validate({ body: registerSchema }),
  register,
);
router.post(
  "/login",
  authRateLimiter,
  validate({ body: loginSchema }),
  login,
);
router.post(
  "/refresh",
  authRateLimiter,
  validate({ body: refreshTokenSchema }),
  refresh,
);
router.post("/logout", logout);

router.get("/me", requireAuth, getMe);
router.patch(
  "/me",
  requireAuth,
  validate({ body: updateProfileSchema }),
  updateProfile,
);
router.post(
  "/change-password",
  requireAuth,
  validate({ body: changePasswordSchema }),
  changePassword,
);

export default router;
