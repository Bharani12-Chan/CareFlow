import bcrypt from "bcryptjs";
import { z } from "zod";
import { parse } from "cookie";

import {
  randomBytes,
  createHash,
  timingSafeEqual,
} from "node:crypto";

import { User, Session } from "./models.js";

const COOKIE_NAME = "careflow_session";

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export const asyncHandler = (handler) => {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
};

export function validate(schema, value) {
  const result = schema.safeParse(value);

  if (!result.success) {
    throw new AppError(
      result.error.issues.map((issue) => issue.message).join(". "),
      400
    );
  }

  return result.data;
}

export const passwordSchema = z
  .string()
  .min(10, "Password must contain at least 10 characters.")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password is too long."
  );

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function verifyInvite(code) {
  const expected = process.env.ADMIN_INVITE_CODE || "";

  if (expected.length < 24 || typeof code !== "string") {
    return false;
  }

  const a = Buffer.from(hash(code), "hex");
  const b = Buffer.from(hash(expected), "hex");

  return timingSafeEqual(a, b);
}

export function allowedOrigin(origin) {
  const origins = (process.env.APP_ORIGIN || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  return origins.includes(origin);
}


/* =========================
   CROSS-SITE REQUEST CHECK
========================= */

export function originGuard(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }

  const origin = req.get("origin");

  if (!origin || !allowedOrigin(origin)) {
    return next(new AppError("Request origin not permitted.", 403));
  }

  if (!req.is("application/json")) {
    return next(new AppError("Expected JSON request.", 415));
  }

  next();
}


/* =========================
   SESSION AUTHENTICATION
========================= */

function cookieToken(header = "") {
  return parse(header || "")[COOKIE_NAME];
}

export async function userFromCookie(header) {
  const token = cookieToken(header);

  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }

  const session = await Session.findOne({
    tokenHash: hash(token),

    expiresAt: {
      $gt: new Date(),
    },
  }).lean();

  if (!session) return null;

  return User.findOne({
    _id: session.userId,
    active: true,
  }).lean();
}

export const optionalAuth = asyncHandler(async (req, res, next) => {
  req.user = await userFromCookie(req.headers.cookie);
  next();
});

export function requireAuth(req, res, next) {
  if (!req.user) {
    return next(new AppError("Authentication required.", 401));
  }

  next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError("Authentication required.", 401));
    }

    if (req.user.role !== role) {
      return next(new AppError("Access denied.", 403));
    }

    next();
  };
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  };
}

export async function revokeSession(req) {
  const token = cookieToken(req.headers.cookie);

  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await Session.deleteOne({
      tokenHash: hash(token),
    });
  }
}

export async function createSession(req, res, userId) {
  await revokeSession(req);

  const token = randomBytes(32).toString("hex");

  const hours = Number(process.env.SESSION_HOURS || 12);

  const maxAge =
    Math.min(Math.max(hours || 12, 1), 24) * 60 * 60 * 1000;

  await Session.create({
    userId,
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + maxAge),
  });

  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}


/* =========================
   ERROR HANDLING
========================= */

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error.code === 11000) {
    return res.status(409).json({
      message: "This record already exists. Please refresh and retry.",
    });
  }

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      message: "Invalid input data.",
    });
  }

  const status =
    error instanceof AppError
      ? error.status
      : error.status === 400
      ? 400
      : 500;

  if (status === 500) {
    console.error("API error:", error.name);
  }

  res.status(status).json({
    message:
      status === 500
        ? "Unexpected server error. Please try again."
        : error.message,
  });
}