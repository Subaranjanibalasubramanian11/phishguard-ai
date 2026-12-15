import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Please provide a valid email address.").toLowerCase(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(128, "Password must be at most 128 characters."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export const urlScanSchema = z.object({
  url: z
    .string()
    .trim()
    .min(3, "URL must be at least 3 characters.")
    .max(4096, "URL exceeds maximum length of 4096 characters.")
    .refine((val) => !/\s/.test(val), "URL must not contain whitespace."),
});

export const emailScanSchema = z
  .object({
    subject: z.string().max(300).optional().default(""),
    body: z.string().max(50000).optional().default(""),
    sender: z.string().max(200).optional().default(""),
    reply_to: z.string().max(200).optional().default(""),
  })
  .refine(
    (data) => Boolean(data.subject.trim() || data.body.trim()),
    "At least one of 'subject' or 'body' must be non-empty."
  );

export const extensionCheckSchema = z.object({
  url: z
    .string()
    .trim()
    .min(3, "URL must be at least 3 characters.")
    .max(4096, "URL exceeds maximum length of 4096 characters.")
    .refine((val) => !/\s/.test(val), "URL must not contain whitespace."),
});

export const scansQuerySchema = z.object({
  q: z.string().trim().max(200).optional().default(""),
  scanType: z.enum(["url", "email"]).optional(),
  riskLevel: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
  prediction: z.enum(["Legitimate", "Phishing"]).optional(),
  sortBy: z.enum(["createdAt", "riskScore"]).optional().default("createdAt"),
  order: z.enum(["asc", "desc"]).optional().default("desc"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});
