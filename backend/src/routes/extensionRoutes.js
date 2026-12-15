import { Router } from "express";
import { extensionCheckUrl } from "../controllers/scanController.js";
import { optionalAuth } from "../middleware/auth.js";
import { extensionLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { extensionCheckSchema } from "../validators/schemas.js";

const router = Router();

router.post(
  "/check-url",
  extensionLimiter,
  optionalAuth,
  validate(extensionCheckSchema),
  extensionCheckUrl
);

export default router;
