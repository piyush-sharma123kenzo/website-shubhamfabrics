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
const looks = await import("../src/services/looks.js");

let server;
let ownerToken;
let contentToken;
let enquiryToken;

async function resetTables() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "LookImage", "Look", "ActivityLog", "PasswordResetToken", "AdminSession", "AdminUser", "Role" RESTART IDENTITY CASCADE',
  );
}

async function seedAdmins() {
  await ensureRoles();
  const password = "LooksPass12345";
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

// A real JPEG generated in memory, so processing and dimension checks run for real.
async function makeJpeg(width, height, colour = { r: 180, g: 120, b: 90 }) {
  return sharp({ create: { width, height, channels: 3, background: colour } }).jpeg().toBuffer();
}

async function upload(lookId, files, token = contentToken) {
  const form = new FormData();
  for (const file of files) {
    form.append("images", new Blob([file.buffer], { type: file.type }), file.name);
  }
  const response = await fetch(`${server.url}/api/admin/looks/${lookId}/images`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  return { status: response.status, json: await response.json() };
}

async function lookBySlug(slug) {
  return prisma.look.findUniqueOrThrow({ where: { slug } });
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
  await prisma.$executeRawUnsafe('TRUNCATE "LookImage", "Look" RESTART IDENTITY CASCADE');
  await looks.seedLookSlots();
});

test("the 20 Look slots are created once and stay unpublished", async () => {
  assert.equal(await prisma.look.count(), 20);
  assert.equal(await looks.seedLookSlots(), 0, "running the seed again must not create duplicates");
  const publicList = await call(server.url, "/api/looks");
  assert.equal(publicList.status, 200);
  assert.deepEqual(publicList.json.looks, [], "draft Looks must not be public");
});

test("a Look cannot be published without at least one image", async () => {
  const look = await lookBySlug("look-1");
  const res = await call(server.url, `/api/admin/looks/${look.id}`, { method: "PATCH", token: contentToken, body: { isPublished: true } });
  assert.equal(res.status, 400);
  assert.match(res.json.message, /at least one image/);
});

test("uploading images links them to the chosen Look and makes the first one the cover", async () => {
  const look = await lookBySlug("look-1");
  const big = await makeJpeg(3000, 2000);
  const second = await makeJpeg(1600, 2400, { r: 40, g: 60, b: 90 });
  const res = await upload(look.id, [
    { name: "one.jpg", buffer: big, type: "image/jpeg" },
    { name: "two.jpg", buffer: second, type: "image/jpeg" },
  ]);
  assert.equal(res.status, 201);
  assert.equal(res.json.images.length, 2);

  const stored = await prisma.lookImage.findMany({ where: { lookId: look.id }, orderBy: { displayOrder: "asc" } });
  assert.equal(stored.length, 2);
  assert.equal(stored[0].isCoverImage, true);
  assert.equal(stored[1].isCoverImage, false);
  assert.equal(stored[0].mimeType, "image/webp");
  assert.ok(stored[0].width <= 1800 && stored[0].height <= 1800, "full image is resized for the web");
  assert.ok(stored[0].imageData.length > 1000 && stored[0].thumbData.length > 100, "both variants are stored in the database");
  assert.ok(stored[0].thumbData.length < stored[0].imageData.length, "thumbnail is smaller than the full image");
});

test("a batch with one invalid file saves nothing", async () => {
  const look = await lookBySlug("look-2");
  const good = await makeJpeg(1200, 1200);
  const res = await upload(look.id, [
    { name: "good.jpg", buffer: good, type: "image/jpeg" },
    { name: "notes.txt", buffer: Buffer.from("not an image"), type: "text/plain" },
  ]);
  assert.equal(res.status, 400);
  assert.match(res.json.message, /notes\.txt: This image format is not supported\./);
  assert.equal(await prisma.lookImage.count({ where: { lookId: look.id } }), 0);
});

test("images of any small or unusual dimensions are accepted and never enlarged", async () => {
  const look = await lookBySlug("look-3");
  const sizes = [[100, 100], [300, 200], [500, 500], [600, 400], [1920, 1080], [1, 1]];
  const files = [];
  for (const [w, h] of sizes) files.push({ name: `${w}x${h}.jpg`, buffer: await makeJpeg(w, h), type: "image/jpeg" });
  const res = await upload(look.id, files);
  assert.equal(res.status, 201, res.json.message);
  const stored = await prisma.lookImage.findMany({ where: { lookId: look.id }, orderBy: { displayOrder: "asc" } });
  // Small images keep their size; only the 1920 x 1080 image is scaled down to fit the 1800 pixel web limit.
  assert.deepEqual(stored.slice(0, 4).map((i) => [i.width, i.height]), [[100, 100], [300, 200], [500, 500], [600, 400]]);
  assert.equal(stored[4].width, 1800);
  assert.deepEqual([stored[5].width, stored[5].height], [1, 1]);
});

test("GIF, AVIF and BMP uploads are accepted and stored as WebP", async () => {
  const look = await lookBySlug("look-4");
  const png = await sharp({ create: { width: 300, height: 200, channels: 3, background: { r: 10, g: 200, b: 30 } } }).png().toBuffer();
  const gif = await sharp(png).gif().toBuffer();
  const avif = await sharp(png).avif().toBuffer();
  // Uncompressed 24-bit BMP, 4x2 pixels, bottom-up with 4-byte padded rows (rows are 12 bytes, already aligned).
  const bmp = Buffer.alloc(54 + 12 * 2);
  bmp.write("BM", 0, "latin1");
  bmp.writeUInt32LE(bmp.length, 2);
  bmp.writeUInt32LE(54, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(4, 18);
  bmp.writeInt32LE(2, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  const res = await upload(look.id, [
    { name: "a.gif", buffer: gif, type: "image/gif" },
    { name: "b.avif", buffer: avif, type: "image/avif" },
    { name: "c.bmp", buffer: bmp, type: "image/bmp" },
  ]);
  assert.equal(res.status, 201, res.json.message);
  assert.equal(res.json.images.length, 3);
  const stored = await prisma.lookImage.findMany({ where: { lookId: look.id } });
  assert.ok(stored.every((i) => i.mimeType === "image/webp"));
});

test("a file that is not really an image is rejected, whatever its name or declared type says", async () => {
  const look = await lookBySlug("look-5");
  const fake = Buffer.from("this is text, not a picture");
  const res = await upload(look.id, [{ name: "photo.jpg", buffer: fake, type: "image/jpeg" }]);
  assert.equal(res.status, 400);
  assert.match(res.json.message, /photo\.jpg: This image format is not supported\./);
  const truncated = (await makeJpeg(800, 800)).subarray(0, 300);
  const broken = await upload(look.id, [{ name: "broken.jpg", buffer: truncated, type: "image/jpeg" }]);
  assert.equal(broken.status, 400);
  assert.match(broken.json.message, /broken\.jpg: Unable to process this image\. Please upload a valid image\./);
  assert.equal(await prisma.lookImage.count({ where: { lookId: look.id } }), 0);
});

test("a file over 30 MB is rejected with a clear message", async () => {
  const look = await lookBySlug("look-6");
  const oversize = Buffer.concat([await makeJpeg(800, 800), Buffer.alloc(30 * 1024 * 1024 + 1)]);
  const res = await upload(look.id, [{ name: "huge.jpg", buffer: oversize, type: "image/jpeg" }]);
  assert.equal(res.status, 400);
  assert.match(res.json.message, /Image size must not exceed 30 MB\./);
});

test("every invalid file in a batch is named, and valid files are not saved", async () => {
  const look = await lookBySlug("look-7");
  const res = await upload(look.id, [
    { name: "good.jpg", buffer: await makeJpeg(100, 100), type: "image/jpeg" },
    { name: "one.txt", buffer: Buffer.from("nope"), type: "text/plain" },
    { name: "two.jpg", buffer: Buffer.from("still nope"), type: "image/jpeg" },
  ]);
  assert.equal(res.status, 400);
  assert.match(res.json.message, /one\.txt: This image format is not supported\./);
  assert.match(res.json.message, /two\.jpg: Unable to process this image/);
  assert.equal(await prisma.lookImage.count({ where: { lookId: look.id } }), 0);
});

test("public pages show only published Looks, with only their own images", async () => {
  const look1 = await lookBySlug("look-1");
  const look2 = await lookBySlug("look-2");
  await upload(look1.id, [{ name: "a.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" }, { name: "b.jpg", buffer: await makeJpeg(1200, 1500), type: "image/jpeg" }]);
  await upload(look2.id, [{ name: "c.jpg", buffer: await makeJpeg(1200, 1200, { r: 0, g: 0, b: 0 }), type: "image/jpeg" }]);
  await call(server.url, `/api/admin/looks/${look1.id}`, { method: "PATCH", token: contentToken, body: { isPublished: true, isFeatured: true } });

  const list = await call(server.url, "/api/looks");
  assert.deepEqual(list.json.looks.map((item) => item.slug), ["look-1"]);
  assert.equal(list.json.looks[0].imageCount, 2);
  assert.ok(list.json.looks[0].cover.full.startsWith("/api/looks/images/"));

  const featured = await call(server.url, "/api/looks/featured");
  assert.deepEqual(featured.json.looks.map((item) => item.slug), ["look-1"]);

  const detail = await call(server.url, "/api/looks/look-1");
  assert.equal(detail.status, 200);
  assert.equal(detail.json.look.images.length, 2);
  const ownIds = (await prisma.lookImage.findMany({ where: { lookId: look1.id } })).map((i) => i.id).sort();
  assert.deepEqual(detail.json.look.images.map((i) => i.id).sort(), ownIds, "only LOOK 1 images appear on the LOOK 1 page");

  const hidden = await call(server.url, "/api/looks/look-2");
  assert.equal(hidden.status, 404, "an unpublished Look has no public page");

  const otherImage = await prisma.lookImage.findFirst({ where: { lookId: look2.id } });
  const blocked = await call(server.url, `/api/looks/images/${otherImage.id}/full`);
  assert.equal(blocked.status, 404, "images of unpublished Looks are not served publicly");
});

test("public image bytes are served as WebP with long-lived caching", async () => {
  const look = await lookBySlug("look-1");
  await upload(look.id, [{ name: "a.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" }]);
  await call(server.url, `/api/admin/looks/${look.id}`, { method: "PATCH", token: contentToken, body: { isPublished: true } });
  const image = await prisma.lookImage.findFirstOrThrow({ where: { lookId: look.id } });

  const response = await fetch(`${server.url}/api/looks/images/${image.id}/thumb`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/webp");
  assert.match(response.headers.get("cache-control"), /immutable/);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.ok(bytes.equals(Buffer.from(image.thumbData)), "served bytes match the stored thumbnail");
});

test("only one cover image exists per Look and cover can be moved", async () => {
  const look = await lookBySlug("look-1");
  await upload(look.id, [
    { name: "a.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" },
    { name: "b.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" },
  ]);
  const [first, second] = await prisma.lookImage.findMany({ where: { lookId: look.id }, orderBy: { displayOrder: "asc" } });
  const res = await call(server.url, `/api/admin/looks/images/${second.id}/cover`, { method: "POST", token: contentToken });
  assert.equal(res.status, 200);
  const covers = await prisma.lookImage.findMany({ where: { lookId: look.id, isCoverImage: true } });
  assert.deepEqual(covers.map((c) => c.id), [second.id]);
  assert.equal((await prisma.lookImage.findUniqueOrThrow({ where: { id: first.id } })).isCoverImage, false);
});

test("image order can be changed within a Look", async () => {
  const look = await lookBySlug("look-1");
  await upload(look.id, [
    { name: "a.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" },
    { name: "b.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" },
    { name: "c.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" },
  ]);
  const images = await prisma.lookImage.findMany({ where: { lookId: look.id }, orderBy: { displayOrder: "asc" } });
  const newOrder = [images[2].id, images[0].id, images[1].id];
  const res = await call(server.url, `/api/admin/looks/${look.id}/images/order`, { method: "PUT", token: contentToken, body: { imageIds: newOrder } });
  assert.equal(res.status, 200);
  const detail = await call(server.url, `/api/admin/looks/${look.id}`, { token: contentToken });
  assert.deepEqual(detail.json.look.images.map((i) => i.id), newOrder);
});

test("an image from another Look cannot be reordered into this one", async () => {
  const look1 = await lookBySlug("look-1");
  const look2 = await lookBySlug("look-2");
  await upload(look1.id, [{ name: "a.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" }]);
  await upload(look2.id, [{ name: "b.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" }]);
  const foreign = await prisma.lookImage.findFirstOrThrow({ where: { lookId: look2.id } });
  const own = await prisma.lookImage.findFirstOrThrow({ where: { lookId: look1.id } });
  const res = await call(server.url, `/api/admin/looks/${look1.id}/images/order`, { method: "PUT", token: contentToken, body: { imageIds: [own.id, foreign.id] } });
  assert.equal(res.status, 400);
});

test("deleting the cover promotes the next image and deleting every image keeps the Look", async () => {
  const look = await lookBySlug("look-1");
  await upload(look.id, [
    { name: "a.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" },
    { name: "b.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" },
  ]);
  await call(server.url, `/api/admin/looks/${look.id}`, { method: "PATCH", token: contentToken, body: { isPublished: true } });
  const [cover, next] = await prisma.lookImage.findMany({ where: { lookId: look.id }, orderBy: { displayOrder: "asc" } });

  let res = await call(server.url, `/api/admin/looks/images/${cover.id}`, { method: "DELETE", token: contentToken });
  assert.equal(res.status, 200);
  assert.equal((await prisma.lookImage.findUniqueOrThrow({ where: { id: next.id } })).isCoverImage, true);
  assert.ok(await prisma.look.findUnique({ where: { id: look.id } }), "the Look survives an image deletion");

  res = await call(server.url, `/api/admin/looks/images/${next.id}`, { method: "DELETE", token: contentToken });
  assert.equal(res.status, 200);
  const after = await prisma.look.findUniqueOrThrow({ where: { id: look.id } });
  assert.equal(after.isPublished, false, "a Look with no images is unpublished automatically");
});

test("replacing an image keeps its position and cover status", async () => {
  const look = await lookBySlug("look-1");
  await upload(look.id, [
    { name: "a.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" },
    { name: "b.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" },
  ]);
  const target = await prisma.lookImage.findFirstOrThrow({ where: { lookId: look.id, displayOrder: 2 } });
  const form = new FormData();
  form.append("image", new Blob([await makeJpeg(1000, 1400)], { type: "image/jpeg" }), "new.jpg");
  const res = await fetch(`${server.url}/api/admin/looks/images/${target.id}/replace`, { method: "PUT", headers: { Authorization: `Bearer ${contentToken}` }, body: form });
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.image.displayOrder, 2);
  assert.equal(await prisma.lookImage.count({ where: { id: target.id } }), 0, "the old image is removed");
  assert.equal(await prisma.lookImage.count({ where: { lookId: look.id } }), 2);
});

test("deleting a Look removes only its own images", async () => {
  const look1 = await lookBySlug("look-1");
  const look2 = await lookBySlug("look-2");
  await upload(look1.id, [{ name: "a.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" }]);
  await upload(look2.id, [{ name: "b.jpg", buffer: await makeJpeg(1200, 1200), type: "image/jpeg" }]);
  const res = await call(server.url, `/api/admin/looks/${look1.id}`, { method: "DELETE", token: ownerToken });
  assert.equal(res.status, 200);
  assert.equal(await prisma.lookImage.count({ where: { lookId: look1.id } }), 0);
  assert.equal(await prisma.lookImage.count({ where: { lookId: look2.id } }), 1);
});

test("Look order and details can be changed by a content manager", async () => {
  const ids = (await prisma.look.findMany({ orderBy: { lookNumber: "asc" }, select: { id: true } })).map((l) => l.id);
  const reversed = [...ids].reverse();
  let res = await call(server.url, "/api/admin/looks/order", { method: "PUT", token: contentToken, body: { lookIds: reversed } });
  assert.equal(res.status, 200);
  const first = await prisma.look.findFirstOrThrow({ orderBy: { displayOrder: "asc" } });
  assert.equal(first.id, reversed[0]);

  const look = await lookBySlug("look-5");
  res = await call(server.url, `/api/admin/looks/${look.id}`, { method: "PATCH", token: contentToken, body: { title: "Festive Silks", description: "Hand-finished." } });
  assert.equal(res.status, 200);
  assert.equal(res.json.look.title, "Festive Silks");
});

test("admin Look endpoints require sign-in and the right role", async () => {
  const anonymous = await call(server.url, "/api/admin/looks");
  assert.equal(anonymous.status, 401);
  const wrongRole = await call(server.url, "/api/admin/looks", { token: enquiryToken });
  assert.equal(wrongRole.status, 403);
  const allowed = await call(server.url, "/api/admin/looks", { token: contentToken });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.json.looks.length, 20);
});

test("Look numbers outside 1 to 20 are rejected", async () => {
  const res = await call(server.url, "/api/admin/looks", { method: "POST", token: contentToken, body: { lookNumber: 21, title: "Too many" } });
  assert.equal(res.status, 400);
});

test("unknown Look and image IDs fail safely", async () => {
  const res = await call(server.url, "/api/admin/looks/not-a-real-id", { token: contentToken });
  assert.equal(res.status, 404);
  const image = await call(server.url, "/api/looks/images/not-a-real-id/full");
  assert.equal(image.status, 404);
});
