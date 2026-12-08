import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { requireTestDatabase, startServer } from "./helpers.js";

process.env.LOGIN_RATE_LIMIT = "1000";
process.env.CORS_ORIGIN = "http://localhost:5173";
process.env.FRONTEND_URL = "http://localhost:5173";

requireTestDatabase();

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/lib/prisma.js");
const { ensureRoles } = await import("../src/services/auth.js");
const { hashPassword } = await import("../src/lib/security.js");
const { ROLES } = await import("../src/lib/roles.js");

let server;
let ownerToken;
let contentToken;
let enquiryToken;

const HOUR = 60 * 60 * 1000;
const future = (ms) => new Date(Date.now() + ms).toISOString();
const past = (ms) => new Date(Date.now() - ms).toISOString();

async function resetTables() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Banner", "Festival", "HomepageItem", "HomepageSection", "MediaAsset", "ActivityLog", "PasswordResetToken", "AdminSession", "AdminUser", "Role" RESTART IDENTITY CASCADE',
  );
}

async function seedAdmins() {
  await ensureRoles();
  const password = "CmsPass1234567";
  const roles = {
    owner: await prisma.role.findUniqueOrThrow({ where: { name: ROLES.OWNER } }),
    content: await prisma.role.findUniqueOrThrow({ where: { name: ROLES.CONTENT } }),
    enquiry: await prisma.role.findUniqueOrThrow({ where: { name: ROLES.ENQUIRY } }),
  };
  const hash = await hashPassword(password);
  await prisma.adminUser.create({ data: { email: "owner@example.com", name: "Owner", passwordHash: hash, roleId: roles.owner.id } });
  await prisma.adminUser.create({ data: { email: "content@example.com", name: "Content", passwordHash: hash, roleId: roles.content.id } });
  await prisma.adminUser.create({ data: { email: "enquiry@example.com", name: "Enquiry", passwordHash: hash, roleId: roles.enquiry.id } });
  const login = async (email) => (await api("POST", "/api/admin/login", { body: { email, password } })).json.token;
  ownerToken = await login("owner@example.com");
  contentToken = await login("content@example.com");
  enquiryToken = await login("enquiry@example.com");
}

async function api(method, path, { body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${server.url}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, headers: response.headers, json: text ? JSON.parse(text) : null };
}

async function uploadImage(token = contentToken) {
  const buffer = await sharp({ create: { width: 1600, height: 900, channels: 3, background: { r: 120, g: 80, b: 60 } } }).jpeg().toBuffer();
  const form = new FormData();
  form.append("images", new Blob([buffer], { type: "image/jpeg" }), "banner.jpg");
  form.append("category", "BACKGROUND");
  form.append("altText", "Banner background");
  const response = await fetch(`${server.url}/api/admin/media/assets`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const json = await response.json();
  assert.equal(response.status, 201, JSON.stringify(json));
  return json.created[0].id;
}

function validBanner(overrides = {}) {
  return {
    internalName: "Summer edit",
    heading: "The Summer Edit",
    status: "PUBLISHED",
    ctaLabel: "Shop now",
    ctaUrl: "/categories/sarees",
    ...overrides,
  };
}

before(async () => {
  server = await startServer(createApp());
  await resetTables();
  await seedAdmins();
});

after(async () => {
  await server.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE "Banner", "Festival", "HomepageItem", "HomepageSection" RESTART IDENTITY CASCADE');
});

test("homepage defaults are created once, with the six sections and three workshop images", async () => {
  const first = await api("GET", "/api/admin/cms/homepage", { token: contentToken });
  assert.equal(first.status, 200);
  assert.deepEqual(first.json.sections.map((s) => s.key), ["ABOUT", "WORKSHOP", "TRENDING", "PRIVATE_VIEWING", "VALUES", "SHOWROOM"]);
  const workshop = first.json.sections.find((s) => s.key === "WORKSHOP");
  assert.equal(workshop.items.length, 3);

  // Running it again must not duplicate sections or items.
  await api("GET", "/api/admin/cms/homepage", { token: contentToken });
  const count = await prisma.homepageSection.count();
  const items = await prisma.homepageItem.count();
  assert.equal(count, 6);
  assert.equal(items, 3 + 4);
});

test("public homepage hides drafts, scheduled and expired banners, and shows live ones", async () => {
  await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ internalName: "Draft", heading: "Draft", status: "DRAFT" }) });
  await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ internalName: "Later", heading: "Later", startsAt: future(24 * HOUR), endsAt: future(48 * HOUR) }) });
  await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ internalName: "Over", heading: "Over", startsAt: past(48 * HOUR), endsAt: past(HOUR) }) });
  await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ internalName: "Live", heading: "Live now", startsAt: past(HOUR), endsAt: future(HOUR) }) });

  const publicRes = await api("GET", "/api/cms/homepage");
  assert.equal(publicRes.status, 200);
  assert.deepEqual(publicRes.json.banners.map((b) => b.heading), ["Live now"]);
  assert.match(publicRes.headers.get("cache-control"), /max-age=30/);

  const admin = await api("GET", "/api/admin/cms/banners", { token: contentToken });
  const states = Object.fromEntries(admin.json.banners.map((b) => [b.internalName, b.liveState]));
  assert.deepEqual(states, { Draft: "DRAFT", Later: "SCHEDULED", Over: "EXPIRED", Live: "LIVE" });
});

test("a banner cannot end before it starts, and an unsafe link is refused", async () => {
  const backwards = await api("POST", "/api/admin/cms/banners", {
    token: contentToken,
    body: validBanner({ startsAt: future(48 * HOUR), endsAt: future(HOUR) }),
  });
  assert.equal(backwards.status, 400);
  assert.match(backwards.json.message, /end date must be after/);

  const script = await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ ctaUrl: "javascript:alert(1)" }) });
  assert.equal(script.status, 400);

  const protocolRelative = await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ ctaUrl: "//evil.example" }) });
  assert.equal(protocolRelative.status, 400);

  const external = await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ ctaUrl: "https://example.com/offer" }) });
  assert.equal(external.status, 201);
});

test("colours and sizes are range checked", async () => {
  const badColour = await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ textColor: "red" }) });
  assert.equal(badColour.status, 400);
  const badSize = await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ headingSize: 4 }) });
  assert.equal(badSize.status, 400);
  const badCategory = await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ category: "POPUP" }) });
  assert.equal(badCategory.status, 400);
});

test("festival greetings need both dates and are visible only inside their window", async () => {
  const missing = await api("POST", "/api/admin/cms/festivals", { token: contentToken, body: { name: "Diwali", headline: "Happy Diwali", status: "PUBLISHED" } });
  assert.equal(missing.status, 400);

  const created = await api("POST", "/api/admin/cms/festivals", {
    token: contentToken,
    body: { name: "Diwali", headline: "Happy Diwali", status: "PUBLISHED", startsAt: past(HOUR), endsAt: future(HOUR) },
  });
  assert.equal(created.status, 201);

  const publicRes = await api("GET", "/api/cms/homepage");
  assert.equal(publicRes.json.festival.headline, "Happy Diwali");
});

test("homepage sections can be switched off, reordered and their items edited", async () => {
  const off = await api("PATCH", "/api/admin/cms/homepage/SHOWROOM", { token: contentToken, body: { enabled: false } });
  assert.equal(off.status, 200);
  assert.equal(off.json.section.enabled, false);
  const publicRes = await api("GET", "/api/cms/homepage");
  assert.ok(!publicRes.json.sections.some((s) => s.key === "SHOWROOM"));

  const badOrder = await api("PUT", "/api/admin/cms/homepage/order", { token: contentToken, body: { keys: ["ABOUT"] } });
  assert.equal(badOrder.status, 400);

  const reversed = ["SHOWROOM", "VALUES", "PRIVATE_VIEWING", "TRENDING", "WORKSHOP", "ABOUT"];
  const order = await api("PUT", "/api/admin/cms/homepage/order", { token: contentToken, body: { keys: reversed } });
  assert.equal(order.status, 200);
  assert.equal(order.json.sections[0].key, "SHOWROOM");

  const item = await api("POST", "/api/admin/cms/homepage/VALUES/items", { token: contentToken, body: { title: "Fresh", caption: "New item" } });
  assert.equal(item.status, 201);
  const removed = await api("DELETE", `/api/admin/cms/homepage-items/${item.json.item.id}`, { token: contentToken });
  assert.equal(removed.status, 200);

  const unknown = await api("PATCH", "/api/admin/cms/homepage/NOPE", { token: contentToken, body: { enabled: true } });
  assert.equal(unknown.status, 404);
});

test("the admin CMS needs sign-in, and only the Owner or Content Manager may use it", async () => {
  const anonymous = await api("GET", "/api/admin/cms/banners");
  assert.equal(anonymous.status, 401);
  const wrongRole = await api("GET", "/api/admin/cms/banners", { token: enquiryToken });
  assert.equal(wrongRole.status, 403);
  const owner = await api("GET", "/api/admin/cms/summary", { token: ownerToken });
  assert.equal(owner.status, 200);
});

test("a Media Library image used by a banner cannot be deleted until the banner stops using it", async () => {
  const mediaId = await uploadImage();
  const created = await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ backgroundMediaId: mediaId }) });
  assert.equal(created.status, 201);
  assert.equal(created.json.banner.background.id, mediaId);

  const blocked = await api("DELETE", `/api/admin/media/assets/${mediaId}`, { token: contentToken });
  assert.equal(blocked.status, 409);
  assert.equal(blocked.json.details.uses[0].count, 1);

  await api("PATCH", `/api/admin/cms/banners/${created.json.banner.id}`, { token: contentToken, body: { backgroundMediaId: null } });
  const allowed = await api("DELETE", `/api/admin/media/assets/${mediaId}`, { token: contentToken });
  assert.equal(allowed.status, 200);
});

test("banner status changes and duplicates keep their own history", async () => {
  const created = await api("POST", "/api/admin/cms/banners", { token: contentToken, body: validBanner({ status: "DRAFT" }) });
  const id = created.json.banner.id;
  const published = await api("PUT", `/api/admin/cms/banners/${id}/status`, { token: contentToken, body: { status: "PUBLISHED" } });
  assert.equal(published.json.banner.status, "PUBLISHED");
  assert.ok(published.json.banner.publishedAt);

  const copy = await api("POST", `/api/admin/cms/banners/${id}/duplicate`, { token: contentToken });
  assert.equal(copy.status, 201);
  assert.equal(copy.json.banner.status, "DRAFT");
  assert.match(copy.json.banner.internalName, /\(copy\)$/);
});
