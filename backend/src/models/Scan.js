import mongoose from "mongoose";

const scanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    channel: {
      type: String,
      enum: ["web_url", "web_email", "extension_url"],
      required: true,
      index: true,
    },
    scanType: {
      type: String,
      enum: ["url", "email"],
      required: true,
      index: true,
    },
    targetSummary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    senderInfo: {
      senderDomain: { type: String, default: "" },
      replyToDomain: { type: String, default: "" },
    },
    prediction: {
      type: String,
      enum: ["Legitimate", "Phishing"],
      required: true,
      index: true,
    },
    mlProbability: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    riskScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      index: true,
    },
    riskLevel: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      required: true,
      index: true,
    },
    topIndicators: {
      type: [String],
      default: [],
    },
    explanation: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    recommendations: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

scanSchema.index({ userId: 1, createdAt: -1 });

export const Scan = mongoose.model("Scan", scanSchema);
