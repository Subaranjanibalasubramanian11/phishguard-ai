import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { User } from "../models/User.js";

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export async function getOrCreateDemoUser() {
  const demoEmail = "demo@phishguard.local";
  let user = await User.findOne({ email: demoEmail });
  if (!user) {
    user = await User.create({
      name: "PhishGuard Demo Analyst",
      email: demoEmail,
      password: crypto.randomBytes(24).toString("hex"),
      role: "demo",
    });
  }
  return user;
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      return next(new AppError("An account with that email already exists.", 409));
    }

    const user = await User.create({ name, email, password, role: "user" });
    const token = signToken(user);

    return res.status(201).json({
      success: true,
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return next(new AppError("Invalid email or password.", 401));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new AppError("Invalid email or password.", 401));
    }

    const token = signToken(user);
    return res.status(200).json({
      success: true,
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function demoLogin(_req, res, next) {
  try {
    const user = await getOrCreateDemoUser();
    const token = signToken(user);
    return res.status(200).json({
      success: true,
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: serializeUser(req.user),
  });
}
