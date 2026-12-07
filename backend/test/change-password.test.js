import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { requireTestDatabase, startServer, call } from "./helpers.js";

process.env.LOGIN_RATE_LIMIT = "1000";
process.env.CORS_ORIGIN = "http://localhost:5173";
process.env.FRONTEND_URL = "http://localhost:5173";

requireTestDatabase();

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { ensureRoles } = await import("../src/services/auth.js");
const { hashPassword } = await import("../src/lib/security.js");
const { ROLES } = await import("../src/lib/roles.js");

const EMAIL = "owner@example.com";
const OLD = "OldPassword123";
const NEW = "NewPassword456";
let server;

async function login(password) {
  return call(server.url, "/api/admin/login", { method: "POST", body: { email: EMAIL, password } });
}

before(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "EnquiryNote", "CustomerEnquiry", "MediaAsset", "ActivityLog", "PasswordResetToken", "AdminSession", "AdminUser", "Role" RESTART IDENTITY CASCADE',
  );
  await ensureRoles();
  const owner = await prisma.role.findUniqueOrThrow({ where: { name: ROLES.OWNER } });
  await prisma.adminUser.create({
    data: { email: EMAIL, name: "Owner", passwordHash: await hashPassword(OLD), roleId: owner.id },
  });
  server = await startServer(createApp());
});

after(async () => {
  await server?.close();
  await prisma.$disconnect();
});

test("changing the password requires a valid session", async () => {
  const res = await call(server.url, "/api/admin/change-password", {
    method: "POST",
    body: { currentPassword: OLD, newPassword: NEW },
  });
  assert.equal(res.status, 401);
});

test("wrong current password, weak new password and unchanged password are rejected", async () => {
  const { json } = await login(OLD);
  const token = json.token;

  const wrong = await call(server.url, "/api/admin/change-password", {
    method: "POST", token, body: { currentPassword: "not-my-password", newPassword: NEW },
  });
  assert.equal(wrong.status, 400);
  assert.match(wrong.json.message, /current password is incorrect/);

  const weak = await call(server.url, "/api/admin/change-password", {
    method: "POST", token, body: { currentPassword: OLD, newPassword: "short1" },
  });
  assert.equal(weak.status, 400);

  const same = await call(server.url, "/api/admin/change-password", {
    method: "POST", token, body: { currentPassword: OLD, newPassword: OLD },
  });
  assert.equal(same.status, 400);
  assert.match(same.json.message, /must be different/);
});

test("successful change updates the password, keeps this session, and signs out other sessions", async () => {
  const current = (await login(OLD)).json.token;
  const other = (await login(OLD)).json.token;

  const res = await call(server.url, "/api/admin/change-password", {
    method: "POST", token: current, body: { currentPassword: OLD, newPassword: NEW },
  });
  assert.equal(res.status, 200);

  assert.equal((await call(server.url, "/api/admin/me", { token: current })).status, 200, "current session stays signed in");
  assert.equal((await call(server.url, "/api/admin/me", { token: other })).status, 401, "other session is signed out");

  assert.equal((await login(OLD)).status, 401, "old password no longer works");
  assert.equal((await login(NEW)).status, 200, "new password works");

  const log = await prisma.activityLog.findFirst({ where: { action: "admin.password_changed" }, orderBy: { createdAt: "desc" } });
  assert.ok(log, "password change is written to the activity log");
  assert.equal(JSON.stringify(log).includes(NEW), false, "passwords never appear in the log");
});
