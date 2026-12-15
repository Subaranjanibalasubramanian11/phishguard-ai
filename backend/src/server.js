import app from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";

async function startServer() {
  if (!env.jwtSecret) {
    console.error("FATAL: JWT_SECRET is missing in backend/.env");
    process.exit(1);
  }
  if (!env.mlInternalApiKey) {
    console.error("FATAL: ML_INTERNAL_API_KEY is missing in backend/.env");
    process.exit(1);
  }

  try {
    await connectDB(env.mongoUri);
    console.log("Connected to MongoDB:", env.mongoUri);

    app.listen(env.port, () => {
      console.log(`PhishGuard Backend listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
}

startServer();
