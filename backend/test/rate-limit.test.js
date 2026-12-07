import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { requireTestDatabase, resetDatabase, startServer, call } from "./helpers.js";

process.env.LOGIN_RATE_LIMIT = "3";
process.env.PASSWORD_RESET_RATE_LIMIT = "2";

requireTestDatabase();

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
let server;

before(async () => {
  await resetDatabase();
  server = await startServer(createApp());
});

after(async () => {
  await server?.close();
  await resetDatabase();
  await prisma.$disconnect();
});

test("login is rate limited per network after the configured number of attempts", async () => {
  const statuses = [];
  for (let i = 0; i < 4; i += 1) {
    const res = await call(server.url, "/api/admin/login", {
      method: "POST",
      body: { email: "someone@example.com", password: "WrongPassword999" },
    });
    statuses.push(res.status);
    if (i === 3) {
      assert.equal(res.status, 429);
      assert.match(res.json.message, /Too many sign-in attempts/);
      assert.ok(res.headers.get("ratelimit-policy") || res.headers.get("ratelimit"), "rate limit headers expected");
    }
  }
  assert.deepEqual(statuses, [401, 401, 401, 429]);
});

test("password reset requests are rate limited", async () => {
  const statuses = [];
  for (let i = 0; i < 3; i += 1) {
    const res = await call(server.url, "/api/admin/forgot-password", { method: "POST", body: { email: "x@example.com" } });
    statuses.push(res.status);
  }
  assert.deepEqual(statuses, [200, 200, 429]);
});
