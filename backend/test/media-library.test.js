import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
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
const media = await import("../src/services/media.js");

let server;
let ownerToken;
let contentToken;
let enquiryToken;
let usageBlocked = false;

async function resetTables() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "MediaAsset", "ActivityLog", "PasswordResetToken", "AdminSession", "AdminUser", "Role" RESTART IDENTITY CASCADE',
  );
}

async function seedAdmins() {
  await ensureRoles();
  const password = "MediaPass12345";
  const roles = {
    owner: await prisma.role.findUniqueOrThrow({ where: { name: ROLES.OWNER } }),
    content: await prisma.role.findUniqueOrThrow({ where: { name: ROLES.CONTENT } }),
    enquiry: await prisma.role.findUniqueOrThrow({ where: { name: ROLES.ENQUIRY } }),
  };
  const hash = await hashPassword(password);
  await prisma.adminUser.create({ data: { email: "owner@example.com", name: "Owner", passwordHash: hash, roleId: roles.owner.id } });
  await prisma.adminUser.create({ data: { email: "content@example.com", name: "Content", passwordHash: hash, roleId: roles.content.id } });
  await prisma.adminUser.create({ data: { email: "enquiry@example.com", name: "Enquiry", passwordHash: hash, roleId: roles.enquiry.id } });
  const login = async (email) => (await call(server.url, "/api/admin/login", { method: "POST", body: { email, password } })).json.token;
  ownerToken = await login("owner@example.com");
  contentToken = await login("content@example.com");
  enquiryToken = await login("enquiry@example.com");
}

async function jpeg(width = 1200, height = 900, color = { r: 180, g: 120, b: 90 }) {
  return sharp({ create: { width, height, channels: 3, background: color } }).jpeg().toBuffer();
}

async function png(width = 900, height = 900, color = { r: 20, g: 60, b: 120 }) {
  return sharp({ create: { width, height, channels: 3, background: color } }).png().toBuffer();
}

async function webp(width = 1000, height = 800, color = { r: 90, g: 160, b: 60 }) {
  return sharp({ create: { width, height, channels: 3, background: color } }).webp().toBuffer();
}

function fileField(buffer, name, type) {
  return { buffer, name, type };
}

async function upload(files, fields = {}, token = contentToken, path = "/api/admin/media/assets") {
  const form = new FormData();
  for (const file of files) form.append("images", new Blob([file.buffer], { type: file.type }), file.name);
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  const response = await fetch(`${server.url}${path}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  return { status: response.status, json: await response.json() };
}

async function replace(id, file, token = contentToken) {
  const form = new FormData();
  form.append("image", new Blob([file.buffer], { type: file.type }), file.name);
  const response = await fetch(`${server.url}/api/admin/media/assets/${id}/replace`, { method: "PUT", headers: { Authorization: `Bearer ${token}` }, body: form });
  return { status: response.status, json: await response.json() };
}

before(async () => {
  server = await startServer(createApp());
  await resetTables();
  await seedAdmins();
  // Stand-in for a module (such as banners) that references media. Usage is switched on per test.
  media.registerMediaUsage("Test banner", async () => (usageBlocked ? 1 : 0));
});

after(async () => {
  await server.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  usageBlocked = false;
  await prisma.$executeRawUnsafe('TRUNCATE "MediaAsset" RESTART IDENTITY CASCADE');
});

test("an authorised admin uploads a JPEG; it is stored as optimised WEBP with both sizes", async () => {
  const res = await upload([fileField(await jpeg(3000, 2000), "hero.jpg", "image/jpeg")], { category: "BACKGROUND", altText: "Silk drape" });
  assert.equal(res.status, 201);
  assert.equal(res.json.created.length, 1);
  const item = res.json.created[0];
  assert.equal(item.mimeType, "image/webp");
  assert.equal(item.category, "BACKGROUND");
  assert.equal(item.altText, "Silk drape");
  assert.ok(item.width <= 2400 && item.height <= 2400, "full size is capped");
  assert.match(item.full, /^\/api\/media\/.+\/1\/full$/);
});

test("uploading the same file again does not store a second copy", async () => {
  const bytes = await jpeg();
  const first = await upload([fileField(bytes, "same.jpg", "image/jpeg")]);
  const second = await upload([fileField(bytes, "copy-of-same.jpg", "image/jpeg")]);
  assert.equal(first.json.created.length, 1);
  assert.equal(second.json.created.length, 0);
  assert.equal(second.json.duplicates.length, 1);
  assert.equal(second.json.duplicates[0].id, first.json.created[0].id);
  assert.equal(await prisma.mediaAsset.count(), 1);
});

test("PNG and WEBP are accepted", async () => {
  const res = await upload([fileField(await png(), "logo.png", "image/png"), fileField(await webp(), "pic.webp", "image/webp")]);
  assert.equal(res.status, 201);
  assert.equal(res.json.created.length, 2);
});

test("several files in one batch are all saved", async () => {
  const res = await upload([fileField(await jpeg(900, 900, { r: 1, g: 2, b: 3 }), "a.jpg", "image/jpeg"), fileField(await jpeg(900, 900, { r: 9, g: 8, b: 7 }), "b.jpg", "image/jpeg")], { category: "GALLERY" });
  assert.equal(res.status, 201);
  assert.equal(res.json.created.length, 2);
  assert.equal(res.json.created.every((item) => item.category === "GALLERY"), true);
});

test("SVG files are refused even when renamed to an image", async () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const res = await upload([fileField(svg, "logo.jpg", "image/jpeg")]);
  assert.equal(res.status, 400);
  const asSvg = await upload([fileField(svg, "logo.svg", "image/svg+xml")]);
  assert.equal(asSvg.status, 400);
});

test("a file whose contents do not match its declared type is refused", async () => {
  const res = await upload([fileField(await jpeg(), "fake.png", "image/png")]);
  assert.equal(res.status, 400);
  assert.match(res.json.message, /does not match its file type/);
});

test("plain text renamed to .jpg is refused", async () => {
  const res = await upload([fileField(Buffer.from("hello world, not an image"), "note.jpg", "image/jpeg")]);
  assert.equal(res.status, 400);
});

test("anonymous and non-content admins cannot upload", async () => {
  const anon = await upload([fileField(await jpeg(), "a.jpg", "image/jpeg")], {}, null);
  assert.equal(anon.status, 401);
  const wrongRole = await upload([fileField(await jpeg(), "a.jpg", "image/jpeg")], {}, enquiryToken);
  assert.equal(wrongRole.status, 403);
});

test("an unknown category is refused", async () => {
  const res = await upload([fileField(await jpeg(), "a.jpg", "image/jpeg")], { category: "VIDEO" });
  assert.equal(res.status, 400);
});

test("published bytes are served publicly with the right type and long cache lifetime", async () => {
  const res = await upload([fileField(await jpeg(), "a.jpg", "image/jpeg")]);
  const url = res.json.created[0].thumb;
  const served = await fetch(`${server.url}${url}`);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("content-type"), "image/webp");
  assert.match(served.headers.get("cache-control"), /immutable/);
});

test("metadata can be edited and the list can be searched and filtered", async () => {
  const res = await upload([fileField(await jpeg(), "diwali-banner.jpg", "image/jpeg")], { category: "FESTIVAL" });
  const id = res.json.created[0].id;
  const edit = await call(server.url, `/api/admin/media/assets/${id}`, { method: "PATCH", token: contentToken, body: { title: "Diwali hero", altText: "Lamps", category: "PROMOTIONAL" } });
  assert.equal(edit.status, 200);
  assert.equal(edit.json.asset.title, "Diwali hero");
  assert.equal(edit.json.asset.category, "PROMOTIONAL");
  const bad = await call(server.url, `/api/admin/media/assets/${id}`, { method: "PATCH", token: contentToken, body: { category: "NOPE" } });
  assert.equal(bad.status, 400);
  const search = await call(server.url, "/api/admin/media/assets?q=diwali", { token: contentToken });
  assert.equal(search.json.items.length, 1);
  const filtered = await call(server.url, "/api/admin/media/assets?category=GALLERY", { token: contentToken });
  assert.equal(filtered.json.items.length, 0);
});

test("replacing an image keeps the item, bumps its version and serves the new picture", async () => {
  const original = await upload([fileField(await jpeg(900, 900, { r: 200, g: 0, b: 0 }), "old.jpg", "image/jpeg")]);
  const id = original.json.created[0].id;
  const replaced = await replace(id, fileField(await jpeg(900, 900, { r: 0, g: 0, b: 200 }), "new.jpg", "image/jpeg"));
  assert.equal(replaced.status, 200);
  assert.equal(replaced.json.asset.id, id);
  assert.equal(replaced.json.asset.version, 2);
  assert.match(replaced.json.asset.full, /\/2\/full$/);
  const served = await fetch(`${server.url}${replaced.json.asset.full}`);
  assert.equal(served.status, 200);
});

test("replacing with an image already in the library is refused", async () => {
  const a = await upload([fileField(await jpeg(900, 900, { r: 1, g: 1, b: 1 }), "a.jpg", "image/jpeg")]);
  const bytes = await jpeg(900, 900, { r: 9, g: 9, b: 9 });
  await upload([fileField(bytes, "b.jpg", "image/jpeg")]);
  const res = await replace(a.json.created[0].id, fileField(bytes, "b-again.jpg", "image/jpeg"));
  assert.equal(res.status, 409);
});

test("an image in use on the website cannot be deleted until its references are removed", async () => {
  const res = await upload([fileField(await jpeg(), "in-use.jpg", "image/jpeg")]);
  const id = res.json.created[0].id;
  usageBlocked = true;
  const blocked = await call(server.url, `/api/admin/media/assets/${id}`, { method: "DELETE", token: contentToken });
  assert.equal(blocked.status, 409);
  assert.equal(blocked.json.details.uses[0].label, "Test banner");
  // The item still serves while it is in use.
  assert.equal((await fetch(`${server.url}${res.json.created[0].thumb}`)).status, 200);
  usageBlocked = false;
  const removed = await call(server.url, `/api/admin/media/assets/${id}`, { method: "DELETE", token: contentToken });
  assert.equal(removed.status, 200);
});

test("deleted images disappear publicly and from the list, and can be recovered by uploading them again", async () => {
  const bytes = await jpeg(700, 700, { r: 33, g: 66, b: 99 });
  const res = await upload([fileField(bytes, "gone.jpg", "image/jpeg")]);
  const { id, thumb } = res.json.created[0];
  await call(server.url, `/api/admin/media/assets/${id}`, { method: "DELETE", token: contentToken });
  assert.equal((await fetch(`${server.url}${thumb}`)).status, 404);
  const list = await call(server.url, "/api/admin/media/assets", { token: contentToken });
  assert.equal(list.json.items.length, 0);
  const deletedList = await call(server.url, "/api/admin/media/assets?deleted=true", { token: contentToken });
  assert.equal(deletedList.json.items.length, 1);
  const again = await upload([fileField(bytes, "back.jpg", "image/jpeg")]);
  assert.equal(again.json.created[0].id, id, "same row is restored, not duplicated");
  assert.equal(await prisma.mediaAsset.count(), 1);
});

test("deleting an image twice reports it as not found", async () => {
  const res = await upload([fileField(await jpeg(), "once.jpg", "image/jpeg")]);
  const id = res.json.created[0].id;
  await call(server.url, `/api/admin/media/assets/${id}`, { method: "DELETE", token: contentToken });
  const again = await call(server.url, `/api/admin/media/assets/${id}`, { method: "DELETE", token: contentToken });
  assert.equal(again.status, 404);
});

test("the summary reports live and deleted counts by category", async () => {
  await upload([fileField(await jpeg(), "x.jpg", "image/jpeg")], { category: "PRODUCT" });
  const summary = await call(server.url, "/api/admin/media/summary", { token: contentToken });
  assert.equal(summary.json.summary.total, 1);
  assert.equal(summary.json.summary.byCategory.PRODUCT, 1);
});

test("an invalid date in the list filter is a clear 400, not a server error", async () => {
  const bad = await call(server.url, "/api/admin/media/assets?from=not-a-date", { token: contentToken });
  assert.equal(bad.status, 400);
  assert.match(bad.json.message, /valid date/);
  const good = await call(server.url, "/api/admin/media/assets?from=2026-01-01&to=2030-01-01", { token: contentToken });
  assert.equal(good.status, 200);
});

test("a batch whose files add up to more than 100 MB is refused before any file is decoded", async () => {
  const admin = { id: null };
  // Sizes are declared, not allocated: the check runs on the declared sizes before decoding.
  const files = Array.from({ length: 6 }, (_, i) => ({ buffer: Buffer.from("x"), originalname: `big${i}.jpg`, size: 20 * 1024 * 1024, mimetype: "image/jpeg" }));
  await assert.rejects(media.uploadMedia(files, {}, admin), (error) => error.status === 400 && /100 MB/.test(error.message));
});
