import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { requireTestDatabase, startServer, call } from "./helpers.js";

process.env.LOGIN_RATE_LIMIT = "1000";
process.env.CORS_ORIGIN = "http://localhost:5173";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud";
process.env.CLOUDINARY_API_KEY = "123456";
process.env.CLOUDINARY_API_SECRET = "test-secret";
process.env.EMAIL_FROM = "Shubham Fabrics <enquiries@example.com>";
process.env.RESEND_API_KEY = "re_test_key";
process.env.ENQUIRY_TO = "sales@example.com";

requireTestDatabase();

// Start the fake Resend server before the app loads, because mailer.js reads RESEND_BASE_URL at import time.
const resend = await startFakeResend();
process.env.RESEND_BASE_URL = `http://127.0.0.1:${resend.address().port}`;

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { ensureRoles } = await import("../src/services/auth.js");
const { hashPassword } = await import("../src/lib/security.js");
const { ROLES } = await import("../src/lib/roles.js");
const media = await import("../src/services/media.js");

let server;
let resendRequests = [];
let ownerToken;
let contentToken;

async function resetTables() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "EnquiryNote", "CustomerEnquiry", "MediaAsset", "ActivityLog", "PasswordResetToken", "AdminSession", "AdminUser", "Role" RESTART IDENTITY CASCADE',
  );
}

async function seedAndLogin() {
  await ensureRoles();
  const owner = await prisma.role.findUniqueOrThrow({ where: { name: ROLES.OWNER } });
  const content = await prisma.role.findUniqueOrThrow({ where: { name: ROLES.CONTENT } });
  const password = "OwnerPass12345";
  await prisma.adminUser.create({
    data: { email: "owner@example.com", name: "Owner", passwordHash: await hashPassword(password), roleId: owner.id },
  });
  await prisma.adminUser.create({
    data: { email: "content@example.com", name: "Content", passwordHash: await hashPassword(password), roleId: content.id },
  });
  const login = async (email) => (await call(server.url, "/api/admin/login", { method: "POST", body: { email, password } })).json.token;
  ownerToken = await login("owner@example.com");
  contentToken = await login("content@example.com");
}

function startFakeResend() {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      let data = "";
      req.on("data", (c) => (data += c));
      req.on("end", () => {
        resendRequests.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(data || "{}") });
        const fail = resendRequests.length === 2; // second email fails, to test FAILED handling
        res.writeHead(fail ? 500 : 200, { "Content-Type": "application/json" });
        res.end(fail ? '{"message":"boom"}' : '{"id":"email_1"}');
      });
    });
    s.listen(0, "127.0.0.1", () => resolve(s));
  });
}

const enquiryBody = {
  name: "Asha Traders",
  email: "asha@example.com",
  phone: "9876543210",
  message: "Need 500 metres of cotton shirting.",
  interestItem: "Cotton Shirting",
  interestType: "Fabric",
};

before(async () => {
  await resetTables();
  server = await startServer(createApp());
  await seedAndLogin();
});

after(async () => {
  await server?.close();
  await new Promise((r) => resend?.close(r));
  await prisma.$disconnect();
});

test("Cloudinary signature matches the documented SHA-1 rule", () => {
  const params = { folder: "shubham/products", timestamp: 1700000000, allowed_formats: "jpg,png" };
  const expected = crypto
    .createHash("sha1")
    .update("allowed_formats=jpg,png&folder=shubham/products&timestamp=1700000000test-secret")
    .digest("hex");
  assert.equal(media.signParams(params, "test-secret"), expected);
});

test("upload signature is issued only to allowed folders", async () => {
  const ok = await call(server.url, "/api/admin/media/signature", { method: "POST", token: contentToken, body: { folder: "PRODUCTS" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.upload.folder, "shubham/products");
  assert.match(ok.json.upload.signature, /^[a-f0-9]{40}$/);
  assert.equal(ok.json.upload.apiSecret, undefined, "the API secret must never be returned");

  const bad = await call(server.url, "/api/admin/media/signature", { method: "POST", token: contentToken, body: { folder: "../../etc" } });
  assert.equal(bad.status, 400);
});

test("media signature requires a signed-in admin", async () => {
  const res = await call(server.url, "/api/admin/media/signature", { method: "POST", body: { folder: "PRODUCTS" } });
  assert.equal(res.status, 401);
});

test("uploaded resources are validated before they are saved", () => {
  const good = { public_id: "shubham/products/a1", format: "jpg", bytes: 1000, secure_url: "https://res.cloudinary.com/x.jpg" };
  assert.doesNotThrow(() => media.validateResource(good, "PRODUCTS"));
  assert.throws(() => media.validateResource({ ...good, public_id: "shubham/about/a1" }, "PRODUCTS"), /wrong folder/);
  assert.throws(() => media.validateResource({ ...good, format: "pdf" }, "PRODUCTS"), /Only JPG/);
  assert.throws(() => media.validateResource({ ...good, bytes: media.MAX_BYTES + 1 }, "PRODUCTS"), /10 MB/);
  assert.throws(() => media.validateResource({ ...good, secure_url: "http://insecure" }, "PRODUCTS"), /Invalid image URL/);
});

test("enquiry is saved in the database and emailed through Resend", async () => {
  const res = await call(server.url, "/api/enquiry", { method: "POST", body: enquiryBody });
  assert.equal(res.status, 201);
  assert.equal(resendRequests.length, 1);
  const sent = resendRequests[0];
  assert.equal(sent.url, "/emails");
  assert.equal(sent.auth, "Bearer re_test_key");
  assert.deepEqual(sent.body.to, ["sales@example.com"]);
  assert.equal(sent.body.reply_to, "asha@example.com");

  const row = await prisma.customerEnquiry.findFirstOrThrow({ where: { email: "asha@example.com" } });
  assert.equal(row.emailStatus, "SENT");
  assert.equal(row.status, "NEW");
});

test("a failed email does not lose the enquiry and is recorded", async () => {
  const res = await call(server.url, "/api/enquiry", { method: "POST", body: { ...enquiryBody, email: "fail@example.com" } });
  assert.equal(res.status, 201);
  const row = await prisma.customerEnquiry.findFirstOrThrow({ where: { email: "fail@example.com" } });
  assert.equal(row.emailStatus, "FAILED");
  assert.match(row.emailError, /Resend responded 500/);
});

test("honeypot submissions are accepted but not stored", async () => {
  const before = await prisma.customerEnquiry.count();
  const res = await call(server.url, "/api/enquiry", { method: "POST", body: { ...enquiryBody, websiteUrl_hp: "spam" } });
  assert.equal(res.status, 200);
  assert.equal(await prisma.customerEnquiry.count(), before);
});

test("enquiry managers can list, filter and update enquiries; content managers cannot", async () => {
  const list = await call(server.url, "/api/admin/enquiries?status=NEW&search=asha@example.com", { token: ownerToken });
  assert.equal(list.status, 200);
  assert.equal(list.json.total, 1);
  const id = list.json.items[0].id;

  const forbidden = await call(server.url, "/api/admin/enquiries", { token: contentToken });
  assert.equal(forbidden.status, 403);

  const patched = await call(server.url, `/api/admin/enquiries/${id}`, { method: "PATCH", token: ownerToken, body: { status: "CONTACTED" } });
  assert.equal(patched.status, 200);
  assert.equal(patched.json.enquiry.status, "CONTACTED");

  const badStatus = await call(server.url, `/api/admin/enquiries/${id}`, { method: "PATCH", token: ownerToken, body: { status: "DELETED" } });
  assert.equal(badStatus.status, 400);

  const note = await call(server.url, `/api/admin/enquiries/${id}/notes`, { method: "POST", token: ownerToken, body: { body: "Called, will send samples." } });
  assert.equal(note.status, 201);

  const detail = await call(server.url, `/api/admin/enquiries/${id}`, { token: ownerToken });
  assert.equal(detail.json.enquiry.notes.length, 1);
  assert.equal(detail.json.enquiry.notes[0].body, "Called, will send samples.");
});
