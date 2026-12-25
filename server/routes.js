import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  asyncHandler,
  optionalAuth,
  requireAuth,
  requireRole,
  originGuard,
} from "./middleware.js";

import * as controller from "./controllers.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,

  standardHeaders: true,
  legacyHeaders: false,

  message: {
    message: "Too many authentication attempts. Try again later.",
  },
});

const chatbotLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 12,

  standardHeaders: true,
  legacyHeaders: false,

  message: {
    message: "Too many chat requests. Please wait a minute.",
  },
});

const patient = requireRole("patient");
const admin = requireRole("admin");
const handle = asyncHandler;

router.use(originGuard);
router.use(optionalAuth);


/* =========================
   PUBLIC API
========================= */

router.get(
  "/snapshot",
  handle(controller.snapshot)
);

router.post(
  "/auth/register",
  authLimiter,
  handle(controller.register)
);

router.post(
  "/auth/login",
  authLimiter,
  handle(controller.login)
);

router.post(
  "/auth/logout",
  handle(controller.logout)
);

router.post(
  "/chat",
  chatbotLimiter,
  handle(controller.chatbot)
);


/* =========================
   PATIENT API
========================= */

router.patch(
  "/patients/me",
  patient,
  handle(controller.updateProfile)
);

router.post(
  "/tokens",
  patient,
  handle(controller.bookToken)
);

router.patch(
  "/tokens/cancel",
  patient,
  handle(controller.cancelToken)
);

router.patch(
  "/notifications/read",
  requireAuth,
  handle(controller.readNotifications)
);

router.post(
  "/feedback",
  patient,
  handle(controller.submitFeedback)
);


/* =========================
   ADMIN PATIENT CRUD
========================= */

router.post(
  "/admin/patients",
  admin,
  handle(controller.createPatient)
);

router.patch(
  "/admin/patients",
  admin,
  handle(controller.updatePatient)
);

router.delete(
  "/admin/patients",
  admin,
  handle(controller.removePatient)
);


/* =========================
   ADMIN DOCTORS & QUEUE
========================= */

router.put(
  "/admin/doctors",
  admin,
  handle(controller.saveDoctor)
);

router.post(
  "/admin/tokens",
  admin,
  handle(controller.adminBookToken)
);

router.patch(
  "/admin/tokens/status",
  admin,
  handle(controller.updateStatus)
);


/* =========================
   ADMIN KNOWLEDGE BASE
========================= */

router.put(
  "/admin/knowledge",
  admin,
  handle(controller.saveKnowledge)
);

router.delete(
  "/admin/knowledge",
  admin,
  handle(controller.deleteKnowledge)
);


/* =========================
   ADMIN NOTIFICATIONS
========================= */

router.post(
  "/admin/notifications",
  admin,
  handle(controller.broadcastNotification)
);


/* =========================
   ADMIN SETTINGS
========================= */

router.put(
  "/admin/settings",
  admin,
  handle(controller.saveSettings)
);

router.use((req, res) => {
  res.status(404).json({
    message: "API endpoint not found.",
  });
});

export default router;