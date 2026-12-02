import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import type { Limiters } from "../../middleware/rate-limit";
import * as controller from "../../controllers/auth/auth.controller";

/** /api/auth — sign-in, sessions and passwords */
export default function authRoutes(limiters: Limiters) {
  const router = Router();
  // Lets users who must change their temporary password reach these routes.
  const allowPending = authenticate({ allowPendingPasswordChange: true });
  const signedIn = authenticate();

  router.post("/register", controller.register);
  router.post("/login", limiters.loginPerIp, limiters.loginPerAccount, controller.login);
  router.post("/logout", controller.logout);
  router.post("/logout-all", allowPending, controller.logoutEverywhere);

  router.get("/me", allowPending, controller.me);
  router.patch("/me", signedIn, controller.updateMe);
  router.post("/change-password", allowPending, controller.changePassword);

  router.post("/forgot-password", limiters.passwordReset, controller.forgotPassword);
  router.post("/reset-password", limiters.passwordReset, controller.resetPassword);

  return router;
}
