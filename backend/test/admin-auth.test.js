import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { requireTestDatabase, resetDatabase, startServer, call } from "./helpers.js";

process.env.LOGIN_RATE_LIMIT = "1000";
process.env.PASSWORD_RESET_RATE_LIMIT = "1000";
process.env.CORS_ORIGIN = "http://localhost:5173";
process.env.FRONTEND_URL = "http://localhost:5173";

requireTestDatabase();

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { ensureRoles, createPasswordReset } = await import("../src/services/auth.js");
const { hashPassword } = await import("../src/lib/security.js");
const { ROLES } = await import("../src/lib/roles.js");

const OWNER_EMAIL = "owner@example.com";
const OWNER_PASSWORD = "OwnerPass12345";
const STAFF_EMAIL = "content@example.com";
const STAFF_PASSWORD = "StaffPass12345";
let server;

async function seed() {
  await ensureRoles();
  const owner = await prisma.role.findUniqueOrThrow({ where: { name: ROLES.OWNER } });
  const content = await prisma.role.findUniqueOrThrow({ where: { name: ROLES.CONTENT } });
  await prisma.adminUser.create({
    data: { email: OWNER_EMAIL, name: "Owner", passwordHash: await hashPassword(OWNER_PASSWORD), roleId: owner.id },
  });
  await prisma.adminUser.create({
    data: { email: STAFF_EMAIL, name: "Staff", passwordHash: await hashPassword(STAFF_PASSWORD), roleId: content.id },
  });
}

async function login(email, password) {
  return call(server.url, "/api/admin/login", { method: "POST", body: { email, password } });
}

before(async () => {
  await resetDatabase();
  await seed();
  server = await startServer(createApp());
});

after(async () => {
  await server?.close();
  await resetDatabase();
  await prisma.$disconnect();
});

test("public health endpoints respond", async () => {
  const health = await call(server.url, "/api/health");
  assert.equal(health.status, 200);
  const db = await call(server.url, "/api/health/db");
  assert.equal(db.status, 200);
  assert.equal(db.json.database, "connected");
});

test("admin APIs reject requests without a session", async () => {
  for (const path of ["/api/admin/me", "/api/admin/dashboard", "/api/admin/activity-logs"]) {
    const res = await call(server.url, path);
    assert.equal(res.status, 401, `${path} should require authentication`);
  }
});

test("admin APIs reject forged or malformed tokens", async () => {
  for (const token of ["not-a-real-token", "a".repeat(43), ""]) {
    const res = await call(server.url, "/api/admin/me", { token });
    assert.equal(res.status, 401);
  }
});

test("wrong password and unknown email return the same generic message", async () => {
  const wrongPassword = await login(OWNER_EMAIL, "WrongPassword999");
  const unknownEmail = await login("nobody@example.com", "WrongPassword999");
  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownEmail.status, 401);
  assert.equal(wrongPassword.json.message, unknownEmail.json.message);
});

test("malformed login input is rejected before any database lookup", async () => {
  const res = await call(server.url, "/api/admin/login", { method: "POST", body: { email: "' OR 1=1 --", password: "x" } });
  assert.equal(res.status, 400);
  const missing = await call(server.url, "/api/admin/login", { method: "POST", body: {} });
  assert.equal(missing.status, 400);
});

test("owner signs in, receives an opaque token, and only the hash is stored", async () => {
  const res = await login(OWNER_EMAIL, OWNER_PASSWORD);
  assert.equal(res.status, 200);
  assert.equal(res.json.admin.role, ROLES.OWNER);
  assert.ok(res.json.token.length >= 40);
  assert.equal(res.json.admin.passwordHash, undefined);

  const stored = await prisma.adminSession.findMany();
  assert.ok(stored.length >= 1);
  for (const session of stored) {
    assert.notEqual(session.tokenHash, res.json.token, "raw token must never be stored");
  }
  const user = await prisma.adminUser.findUnique({ where: { email: OWNER_EMAIL } });
  assert.notEqual(user.passwordHash, OWNER_PASSWORD, "password must be hashed");
  assert.ok(user.passwordHash.startsWith("$2"), "bcrypt hash expected");
});

test("authenticated owner can read /me and the dashboard with real counts", async () => {
  const { json } = await login(OWNER_EMAIL, OWNER_PASSWORD);
  const me = await call(server.url, "/api/admin/me", { token: json.token });
  assert.equal(me.status, 200);
  assert.equal(me.json.admin.email, OWNER_EMAIL);

  const dashboard = await call(server.url, "/api/admin/dashboard", { token: json.token });
  assert.equal(dashboard.status, 200);
  const adminCount = await prisma.adminUser.count({ where: { status: "ACTIVE" } });
  assert.equal(dashboard.json.summary.activeAdmins, adminCount);
  assert.ok(Array.isArray(dashboard.json.summary.recentActivity));
});

test("role-based authorization: staff cannot read the owner-only audit log", async () => {
  const staff = await login(STAFF_EMAIL, STAFF_PASSWORD);
  assert.equal(staff.status, 200);
  const denied = await call(server.url, "/api/admin/activity-logs", { token: staff.json.token });
  assert.equal(denied.status, 403);

  const owner = await login(OWNER_EMAIL, OWNER_PASSWORD);
  const allowed = await call(server.url, "/api/admin/activity-logs", { token: owner.json.token });
  assert.equal(allowed.status, 200);
  assert.ok(allowed.json.total >= 1);
});

test("logout revokes the session immediately", async () => {
  const { json } = await login(STAFF_EMAIL, STAFF_PASSWORD);
  const out = await call(server.url, "/api/admin/logout", { method: "POST", token: json.token });
  assert.equal(out.status, 200);
  const after = await call(server.url, "/api/admin/me", { token: json.token });
  assert.equal(after.status, 401);
});

test("expired sessions are rejected", async () => {
  const { json } = await login(STAFF_EMAIL, STAFF_PASSWORD);
  await prisma.adminSession.updateMany({
    where: { admin: { email: STAFF_EMAIL }, revokedAt: null },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  const res = await call(server.url, "/api/admin/me", { token: json.token });
  assert.equal(res.status, 401);
  await prisma.adminSession.updateMany({ where: { admin: { email: STAFF_EMAIL } }, data: { expiresAt: new Date(Date.now() + 3600e3) } });
});

test("disabled accounts cannot sign in and existing sessions stop working", async () => {
  const { json } = await login(STAFF_EMAIL, STAFF_PASSWORD);
  await prisma.adminUser.update({ where: { email: STAFF_EMAIL }, data: { status: "DISABLED" } });
  const res = await call(server.url, "/api/admin/me", { token: json.token });
  assert.equal(res.status, 401);
  const relogin = await login(STAFF_EMAIL, STAFF_PASSWORD);
  assert.equal(relogin.status, 401);
  await prisma.adminUser.update({ where: { email: STAFF_EMAIL }, data: { status: "ACTIVE" } });
});

test("five failed attempts lock the account, even for the correct password", async () => {
  for (let i = 0; i < 4; i += 1) {
    const res = await login(STAFF_EMAIL, "WrongPassword999");
    assert.equal(res.status, 401);
  }
  const fifth = await login(STAFF_EMAIL, "WrongPassword999");
  assert.equal(fifth.status, 429);
  const correctWhileLocked = await login(STAFF_EMAIL, STAFF_PASSWORD);
  assert.equal(correctWhileLocked.status, 429);

  await prisma.adminUser.update({ where: { email: STAFF_EMAIL }, data: { lockedUntil: null, failedLoginCount: 0 } });
  const unlocked = await login(STAFF_EMAIL, STAFF_PASSWORD);
  assert.equal(unlocked.status, 200);
});

test("forgot-password gives the same answer for known and unknown emails", async () => {
  const known = await call(server.url, "/api/admin/forgot-password", { method: "POST", body: { email: OWNER_EMAIL } });
  const unknown = await call(server.url, "/api/admin/forgot-password", { method: "POST", body: { email: "nobody@example.com" } });
  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.equal(known.json.message, unknown.json.message);
});

test("password reset: single-use token, policy enforced, old sessions revoked", async () => {
  const oldSession = await login(OWNER_EMAIL, OWNER_PASSWORD);
  const reset = await createPasswordReset(OWNER_EMAIL, "127.0.0.1");
  assert.ok(reset.token);

  const weak = await call(server.url, "/api/admin/reset-password", { method: "POST", body: { token: reset.token, password: "short" } });
  assert.equal(weak.status, 400);

  const newPassword = "BrandNewPass999";
  const ok = await call(server.url, "/api/admin/reset-password", { method: "POST", body: { token: reset.token, password: newPassword } });
  assert.equal(ok.status, 200);

  const reused = await call(server.url, "/api/admin/reset-password", { method: "POST", body: { token: reset.token, password: "AnotherPass999" } });
  assert.equal(reused.status, 400);

  const oldStillValid = await call(server.url, "/api/admin/me", { token: oldSession.json.token });
  assert.equal(oldStillValid.status, 401, "reset must sign out existing sessions");

  const oldPassword = await login(OWNER_EMAIL, OWNER_PASSWORD);
  assert.equal(oldPassword.status, 401);
  const newLogin = await login(OWNER_EMAIL, newPassword);
  assert.equal(newLogin.status, 200);

  await call(server.url, "/api/admin/logout", { method: "POST", token: newLogin.json.token });
  await prisma.adminUser.update({ where: { email: OWNER_EMAIL }, data: { passwordHash: await hashPassword(OWNER_PASSWORD) } });
});

test("expired reset tokens are rejected", async () => {
  const reset = await createPasswordReset(STAFF_EMAIL, "127.0.0.1");
  await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
  const res = await call(server.url, "/api/admin/reset-password", { method: "POST", body: { token: reset.token, password: "SomethingNew123" } });
  assert.equal(res.status, 400);
});

test("activity log records sign-ins and password resets without secrets", async () => {
  const entries = await prisma.activityLog.findMany();
  const actions = new Set(entries.map((entry) => entry.action));
  for (const expected of ["admin.login", "admin.logout", "admin.login_failed", "admin.password_reset"]) {
    assert.ok(actions.has(expected), `missing audit action ${expected}`);
  }
  const text = JSON.stringify(entries);
  assert.ok(!text.includes(OWNER_PASSWORD) && !text.includes(STAFF_PASSWORD), "passwords must never be logged");
  assert.ok(!/passwordHash|tokenHash/.test(text), "hashes must never be logged");
});

test("CORS only allows the configured frontend origin", async () => {
  const allowed = await call(server.url, "/api/health", { origin: "http://localhost:5173" });
  assert.equal(allowed.headers.get("access-control-allow-origin"), "http://localhost:5173");
  const blocked = await call(server.url, "/api/health", { origin: "https://evil.example" });
  assert.equal(blocked.headers.get("access-control-allow-origin"), null);
});

test("malformed JSON returns 400 without a stack trace", async () => {
  const res = await fetch(`${server.url}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });
  assert.equal(res.status, 400);
  const text = await res.text();
  assert.ok(!text.includes("at "), "no stack traces in responses");
});
