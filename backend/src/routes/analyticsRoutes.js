import { Router } from "express";
import { getAnalyticsSummary } from "../controllers/analyticsController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/summary", requireAuth, getAnalyticsSummary);

export default router;
