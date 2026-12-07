import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { logActivity } from "../lib/activity.js";
import { normaliseEmail, isValidEmail, passwordPolicyError } from "../lib/security.js";
import { ROLES } from "../lib/roles.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { loginLimiter, passwordResetLimiter } from "../middleware/rateLimit.js";
import { prisma } from "../lib/prisma.js";
import * as auth from "../services/auth.js";
import { sendPasswordResetEmail } from "../mailer.js";

const router = Router();

function requestIp(req) {
  return req.ip || null;
}

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const email = normaliseEmail(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!isValidEmail(email) || !password) {
      throw new AppError(400, "Please enter your email and password.");
    }
    const result = await auth.login({
      email,
      password,
      ipAddress: requestIp(req),
      userAgent: req.get("user-agent"),
    });
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", requireAuth, async (req, res, next) => {
  try {
    await auth.logout({ session: req.session, adminId: req.admin.id, ipAddress: requestIp(req) });
    res.json({ success: true, message: "Signed out." });
  } catch (error) {
    next(error);
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ success: true, admin: req.admin });
});

router.get("/dashboard", requireAuth, async (req, res, next) => {
  try {
    res.json({ success: true, summary: await auth.dashboardSummary() });
  } catch (error) {
    next(error);
  }
});

router.get("/activity-logs", requireAuth, requireRole(ROLES.OWNER), async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 25));
    const [total, items] = await Promise.all([
      prisma.activityLog.count(),
      prisma.activityLog.findMany({
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: "desc" },
        include: { admin: { select: { email: true, name: true } } },
      }),
    ]);
    res.json({
      success: true,
      page,
      pageSize,
      total,
      items: items.map((entry) => ({
        id: entry.id,
        action: entry.action,
        module: entry.module,
        recordId: entry.recordId,
        summary: entry.summary,
        ipAddress: entry.ipAddress,
        createdAt: entry.createdAt,
        adminEmail: entry.admin?.email ?? null,
      })),
    });
  } catch (error) {
    next(error);
  }
});

const GENERIC_RESET_MESSAGE =
  "If an administrator account exists for that email, a password reset link has been sent.";

router.post("/forgot-password", passwordResetLimiter, async (req, res, next) => {
  try {
    const email = normaliseEmail(req.body?.email);
    if (isValidEmail(email)) {
      const reset = await auth.createPasswordReset(email, requestIp(req));
      if (reset) {
        const base = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
        const resetUrl = `${base}/admin/reset-password#token=${reset.token}`;
        await sendPasswordResetEmail({ to: reset.admin.email, name: reset.admin.name, resetUrl });
      }
    }
    // Same response whether or not the account exists.
    res.json({ success: true, message: GENERIC_RESET_MESSAGE });
  } catch (error) {
    next(error);
  }
});

router.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    const newPassword = req.body?.newPassword;
    const policyError = passwordPolicyError(newPassword);
    if (policyError) throw new AppError(400, policyError);
    await auth.changePassword({
      adminId: req.admin.id,
      sessionId: req.session.id,
      currentPassword: typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "",
      newPassword,
      ipAddress: requestIp(req),
    });
    res.json({ success: true, message: "Your password has been changed. Other devices have been signed out." });
  } catch (error) {
    next(error);
  }
});

router.post("/reset-password", passwordResetLimiter, async (req, res, next) => {
  try {
    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    const password = req.body?.password;
    if (!token) throw new AppError(400, "This reset link is invalid or has expired. Please request a new one.");
    const policyError = passwordPolicyError(password);
    if (policyError) throw new AppError(400, policyError);
    await auth.resetPassword({ token, password, ipAddress: requestIp(req) });
    res.json({ success: true, message: "Your password has been reset. Please sign in with your new password." });
  } catch (error) {
    next(error);
  }
});

export default router;
