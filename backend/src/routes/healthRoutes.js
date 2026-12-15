import { Router } from "express";
import mongoose from "mongoose";
import * as defaultMlClient from "../services/mlClient.js";

const router = Router();

router.get("/", async (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  const mlClient = req.app.locals.mlClient || defaultMlClient;
  const mlHealth = await mlClient.checkMlHealth();

  const healthy = dbConnected && mlHealth.reachable;
  return res.status(200).json({
    success: true,
    status: healthy ? "ok" : "degraded",
    service: "phishguard-backend",
    database: {
      connected: dbConnected,
    },
    mlService: mlHealth,
    timestamp: new Date().toISOString(),
  });
});

export default router;
