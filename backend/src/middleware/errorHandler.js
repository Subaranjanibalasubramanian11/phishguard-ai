import { env } from "../config/env.js";

export class AppError extends Error {
  constructor(message, statusCode = 500, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err.message === "Origin not allowed by CORS policy") {
    return res.status(403).json({ success: false, error: err.message });
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      error: "Malformed JSON payload.",
    });
  }

  if (err.name === "ValidationError") {
    const details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      error: "Database validation failed.",
      details,
    });
  }

  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      error: "Invalid resource identifier format.",
    });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    return res.status(409).json({
      success: false,
      error: `An account with that ${field} already exists.`,
    });
  }

  const statusCode = err.statusCode || 500;
  const payload = {
    success: false,
    error: err.isOperational ? err.message : "Internal server error.",
  };

  if (err.details) {
    payload.details = err.details;
  }
  if (env.nodeEnv === "development" && !err.isOperational) {
    payload.error = err.message || "Internal server error.";
  }

  return res.status(statusCode).json(payload);
}
