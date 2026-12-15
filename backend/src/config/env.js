import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  mongoUri:
    process.env.MONGODB_URI ||
    process.env.MONGO_URI ||
    "mongodb://127.0.0.1:27017/phishguard_ai",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  mlServiceUrl: (process.env.ML_SERVICE_URL || "http://127.0.0.1:5001").replace(/\/+$/, ""),
  mlInternalApiKey: process.env.ML_INTERNAL_API_KEY || "",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
};
