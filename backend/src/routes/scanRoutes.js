import { Router } from "express";
import {
  exportScanReport,
  getScanById,
  listScans,
  scanEmail,
  scanUrl,
} from "../controllers/scanController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  emailScanSchema,
  scansQuerySchema,
  urlScanSchema,
} from "../validators/schemas.js";

const router = Router();

router.use(requireAuth);

router.post("/url", validate(urlScanSchema), scanUrl);
router.post("/email", validate(emailScanSchema), scanEmail);
router.get("/", validate(scansQuerySchema, "query"), listScans);
router.get("/:id", getScanById);
router.get("/:id/export", exportScanReport);

export default router;
