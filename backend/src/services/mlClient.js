import axios from "axios";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";

const httpClient = axios.create({
  baseURL: env.mlServiceUrl,
  timeout: 15000,
  proxy: false,
});

function handleMlError(err, fallbackMsg) {
  if (err.response) {
    const status = err.response.status;
    const msg = err.response.data?.error || fallbackMsg;
    if (status === 400) {
      return new AppError(msg, 400);
    }
    if (status === 401) {
      return new AppError("Internal ML service authentication failed.", 502);
    }
    return new AppError(msg, 502);
  }
  return new AppError("ML analysis service is currently unreachable.", 503);
}

export async function checkMlHealth() {
  try {
    const res = await httpClient.get("/health", { timeout: 3000 });
    return {
      reachable: true,
      ...res.data,
    };
  } catch {
    return {
      reachable: false,
      status: "unreachable",
    };
  }
}

export async function predictUrlWithMl(url) {
  try {
    const res = await httpClient.post(
      "/predict/url",
      { url },
      {
        headers: {
          "X-API-Key": env.mlInternalApiKey,
        },
      }
    );
    return res.data;
  } catch (err) {
    throw handleMlError(err, "URL analysis failed in ML service.");
  }
}

export async function predictEmailWithMl({ subject = "", body = "", sender = "", reply_to = "" }) {
  try {
    const res = await httpClient.post(
      "/predict/email",
      { subject, body, sender, reply_to },
      {
        headers: {
          "X-API-Key": env.mlInternalApiKey,
        },
      }
    );
    return res.data;
  } catch (err) {
    throw handleMlError(err, "Email analysis failed in ML service.");
  }
}
