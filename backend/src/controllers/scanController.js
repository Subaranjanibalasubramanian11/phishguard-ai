import { AppError } from "../middleware/errorHandler.js";
import { Scan } from "../models/Scan.js";
import * as defaultMlClient from "../services/mlClient.js";
import {
  assessEmailRisk,
  assessUrlRisk,
  sanitizeEmailSummary,
  sanitizeUrlSummary,
} from "../services/riskEngine.js";
import { getOrCreateDemoUser } from "./authController.js";

function getMlClient(req) {
  return req.app.locals.mlClient || defaultMlClient;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function csvSafeCell(value) {
  const str = String(value ?? "");
  const formulaSafe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export async function scanUrl(req, res, next) {
  try {
    const { url } = req.body;
    const mlClient = getMlClient(req);
    const mlResult = await mlClient.predictUrlWithMl(url);
    const assessment = assessUrlRisk(mlResult, url);

    const scan = await Scan.create({
      userId: req.user._id,
      channel: "web_url",
      scanType: "url",
      targetSummary: sanitizeUrlSummary(url),
      prediction: assessment.prediction,
      mlProbability: assessment.mlProbability,
      riskScore: assessment.riskScore,
      riskLevel: assessment.riskLevel,
      topIndicators: assessment.topIndicators,
      explanation: assessment.explanation,
      recommendations: assessment.recommendations,
    });

    return res.status(201).json({
      success: true,
      scan,
    });
  } catch (err) {
    return next(err);
  }
}

export async function scanEmail(req, res, next) {
  try {
    const { subject, body, sender, reply_to } = req.body;
    const mlClient = getMlClient(req);
    const mlResult = await mlClient.predictEmailWithMl({
      subject,
      body,
      sender,
      reply_to,
    });
    const assessment = assessEmailRisk(mlResult);
    const heuristics = mlResult?.heuristics || {};

    const scan = await Scan.create({
      userId: req.user._id,
      channel: "web_email",
      scanType: "email",
      targetSummary: sanitizeEmailSummary(subject, body),
      senderInfo: {
        senderDomain: heuristics.sender_domain || "",
        replyToDomain: heuristics.reply_to_domain || "",
      },
      prediction: assessment.prediction,
      mlProbability: assessment.mlProbability,
      riskScore: assessment.riskScore,
      riskLevel: assessment.riskLevel,
      topIndicators: assessment.topIndicators,
      explanation: assessment.explanation,
      recommendations: assessment.recommendations,
    });

    return res.status(201).json({
      success: true,
      scan,
    });
  } catch (err) {
    return next(err);
  }
}

export async function extensionCheckUrl(req, res, next) {
  try {
    const { url } = req.body;
    const mlClient = getMlClient(req);
    const mlResult = await mlClient.predictUrlWithMl(url);
    const assessment = assessUrlRisk(mlResult, url);

    const owner = req.user || (await getOrCreateDemoUser());

    const scan = await Scan.create({
      userId: owner._id,
      channel: "extension_url",
      scanType: "url",
      targetSummary: sanitizeUrlSummary(url),
      prediction: assessment.prediction,
      mlProbability: assessment.mlProbability,
      riskScore: assessment.riskScore,
      riskLevel: assessment.riskLevel,
      topIndicators: assessment.topIndicators,
      explanation: assessment.explanation,
      recommendations: assessment.recommendations,
    });

    return res.status(200).json({
      success: true,
      scanId: scan._id.toString(),
      riskScore: scan.riskScore,
      riskLevel: scan.riskLevel,
      prediction: scan.prediction,
      mlProbability: scan.mlProbability,
      confidence: scan.mlProbability,
      topIndicators: scan.topIndicators,
      recommendations: scan.recommendations,
      recommendedActions: scan.recommendations,
      explanation: scan.explanation,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listScans(req, res, next) {
  try {
    const { q, scanType, riskLevel, prediction, sortBy, order, page, limit } =
      req.validatedQuery || req.query;

    const filter = { userId: req.user._id };
    if (q) {
      filter.targetSummary = { $regex: escapeRegex(q), $options: "i" };
    }
    if (scanType) filter.scanType = scanType;
    if (riskLevel) filter.riskLevel = riskLevel;
    if (prediction) filter.prediction = prediction;

    const sortDir = order === "asc" ? 1 : -1;
    const sortObj = { [sortBy || "createdAt"]: sortDir };
    const skip = (page - 1) * limit;

    const [scans, total] = await Promise.all([
      Scan.find(filter).sort(sortObj).skip(skip).limit(limit).lean(),
      Scan.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      scans,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function findAccessibleScan(scanId, currentUser) {
  const scan = await Scan.findById(scanId).lean();
  if (!scan) return null;
  if (scan.userId.toString() === currentUser._id.toString()) {
    return scan;
  }
  if (scan.channel === "extension_url") {
    const demoUser = await getOrCreateDemoUser();
    if (scan.userId.toString() === demoUser._id.toString()) {
      return scan;
    }
  }
  return null;
}

export async function getScanById(req, res, next) {
  try {
    const scan = await findAccessibleScan(req.params.id, req.user);

    if (!scan) {
      return next(new AppError("Scan record not found.", 404));
    }

    return res.status(200).json({
      success: true,
      scan,
    });
  } catch (err) {
    return next(err);
  }
}

export async function exportScanReport(req, res, next) {
  try {
    const format = String(req.query.format || "json").toLowerCase();
    if (!["json", "csv"].includes(format)) {
      return next(new AppError("Supported export formats are 'json' and 'csv'.", 400));
    }

    const scan = await findAccessibleScan(req.params.id, req.user);

    if (!scan) {
      return next(new AppError("Scan record not found.", 404));
    }

    const scanId = scan._id.toString();

    if (format === "csv") {
      const headers = [
        "Scan ID",
        "Channel",
        "Scan Type",
        "Target Summary",
        "Prediction",
        "ML Probability",
        "Risk Score",
        "Risk Level",
        "Top Indicators",
        "Recommendations",
        "Created At",
      ];
      const row = [
        scanId,
        scan.channel,
        scan.scanType,
        scan.targetSummary,
        scan.prediction,
        scan.mlProbability,
        scan.riskScore,
        scan.riskLevel,
        (scan.topIndicators || []).join(" | "),
        (scan.recommendations || []).join(" | "),
        new Date(scan.createdAt).toISOString(),
      ];

      const csvContent = `${headers.map(csvSafeCell).join(",")}\n${row.map(csvSafeCell).join(",")}\n`;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="phishguard-scan-${scanId}.csv"`
      );
      return res.status(200).send(csvContent);
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="phishguard-scan-${scanId}.json"`
    );
    return res.status(200).send(JSON.stringify({ success: true, report: scan }, null, 2));
  } catch (err) {
    return next(err);
  }
}
