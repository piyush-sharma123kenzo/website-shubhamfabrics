import { prisma } from "../lib/prisma.js";
import { AppError } from "../lib/errors.js";
import { logActivity } from "../lib/activity.js";
import { ROLE_DEFINITIONS, ROLES } from "../lib/roles.js";
import {
  dummyVerify,
  generateToken,
  hashPassword,
  hashToken,
  passwordPolicyError,
  verifyPassword,
} from "../lib/security.js";

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const RESET_TOKEN_MINUTES = 30;

const INVALID_CREDENTIALS = "Invalid email or password.";

export function sessionHours() {
  const hours = Number(process.env.ADMIN_SESSION_HOURS);
  return Number.isFinite(hours) && hours > 0 ? hours : 8;
}

export async function ensureRoles() {
  for (const role of ROLE_DEFINITIONS) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
  }
}

function publicAdmin(admin) {
  return {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role.name,
  };
}

async function createSession(adminId, { ipAddress, userAgent }) {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + sessionHours() * 60 * 60 * 1000);
  await prisma.adminSession.create({
    data: {
      adminId,
      tokenHash: hashToken(token),
      expiresAt,
      ipAddress,
      userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
    },
  });
  return { token, expiresAt };
}

export async function login({ email, password, ipAddress, userAgent }) {
  const admin = await prisma.adminUser.findUnique({
    where: { email },
    include: { role: true },
  });

  if (!admin || admin.status !== "ACTIVE") {
    await dummyVerify(password);
    throw new AppError(401, INVALID_CREDENTIALS);
  }

  if (admin.lockedUntil && admin.lockedUntil > new Date()) {
    throw new AppError(429, "Too many failed attempts. Please try again in a few minutes.");
  }

  const valid = await verifyPassword(password, admin.passwordHash);
  if (!valid) {
    const failedLoginCount = admin.failedLoginCount + 1;
    const lock = failedLoginCount >= MAX_FAILED_LOGINS;
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        failedLoginCount: lock ? 0 : failedLoginCount,
        lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null,
      },
    });
    await logActivity({
      adminId: admin.id,
      action: "admin.login_failed",
      module: "auth",
      summary: lock ? "Account locked after repeated failures" : "Invalid password",
      ipAddress,
    });
    if (lock) {
      throw new AppError(429, "Too many failed attempts. Please try again in a few minutes.");
    }
    throw new AppError(401, INVALID_CREDENTIALS);
  }

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
  });

  const session = await createSession(admin.id, { ipAddress, userAgent });
  await logActivity({ adminId: admin.id, action: "admin.login", module: "auth", ipAddress });

  return { token: session.token, expiresAt: session.expiresAt, admin: publicAdmin(admin) };
}

// Returns the active admin for a raw bearer token, or null.
export async function getAdminBySessionToken(token) {
  if (!token) return null;
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { admin: { include: { role: true } } },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  if (session.admin.status !== "ACTIVE") return null;
  return { session, admin: publicAdmin(session.admin) };
}

export async function logout({ session, adminId, ipAddress }) {
  await prisma.adminSession.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });
  await logActivity({ adminId, action: "admin.logout", module: "auth", ipAddress });
}

// Creates a reset token for an active admin. Returns null for unknown emails,
// so the caller can respond identically in both cases.
export async function createPasswordReset(email, ipAddress) {
  const admin = await prisma.adminUser.findUnique({
    where: { email },
    include: { role: true },
  });
  if (!admin || admin.status !== "ACTIVE") return null;

  const token = generateToken();
  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { adminId: admin.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.create({
      data: {
        adminId: admin.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_TOKEN_MINUTES * 60 * 1000),
      },
    }),
  ]);
  await logActivity({ adminId: admin.id, action: "admin.password_reset_requested", module: "auth", ipAddress });
  return { token, admin: publicAdmin(admin) };
}

export async function resetPassword({ token, password, ipAddress }) {
  const policyError = passwordPolicyError(password);
  if (policyError) throw new AppError(400, policyError);

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    throw new AppError(400, "This reset link is invalid or has expired. Please request a new one.");
  }

  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.adminUser.update({
      where: { id: record.adminId },
      data: {
        passwordHash,
        passwordChangedAt: new Date(),
        failedLoginCount: 0,
        lockedUntil: null,
      },
    }),
    // Sign out every existing session after a password change.
    prisma.adminSession.updateMany({
      where: { adminId: record.adminId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  await logActivity({ adminId: record.adminId, action: "admin.password_reset", module: "auth", ipAddress });
}

// An admin changes their own password. Requires the current password and keeps only the current session signed in.
export async function changePassword({ adminId, sessionId, currentPassword, newPassword, ipAddress }) {
  const policyError = passwordPolicyError(newPassword);
  if (policyError) throw new AppError(400, policyError);

  const admin = await prisma.adminUser.findUnique({ where: { id: adminId } });
  if (!admin || !(await verifyPassword(currentPassword || "", admin.passwordHash))) {
    throw new AppError(400, "Your current password is incorrect.");
  }
  if (currentPassword === newPassword) {
    throw new AppError(400, "Your new password must be different from your current password.");
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.adminUser.update({
      where: { id: adminId },
      data: { passwordHash, passwordChangedAt: new Date() },
    }),
    prisma.adminSession.updateMany({
      where: { adminId, revokedAt: null, NOT: { id: sessionId } },
      data: { revokedAt: new Date() },
    }),
  ]);
  await logActivity({ adminId, action: "admin.password_changed", module: "auth", ipAddress });
}

export async function dashboardSummary() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [adminCount, activeSessions, recentActivity, logsLastWeek] = await Promise.all([
    prisma.adminUser.count({ where: { status: "ACTIVE" } }),
    prisma.adminSession.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
    prisma.activityLog.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      include: { admin: { select: { email: true, name: true } } },
    }),
    prisma.activityLog.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
  ]);
  return {
    activeAdmins: adminCount,
    activeSessions,
    activityLastSevenDays: logsLastWeek,
    recentActivity: recentActivity.map((entry) => ({
      id: entry.id,
      action: entry.action,
      module: entry.module,
      summary: entry.summary,
      createdAt: entry.createdAt,
      adminEmail: entry.admin?.email ?? null,
    })),
  };
}

export { ROLES };
