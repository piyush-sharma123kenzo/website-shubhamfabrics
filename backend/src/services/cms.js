import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { logActivity } from "../lib/activity.js";
import { mediaUrls, registerMediaUsage } from "./media.js";

// Website content: homepage sections, banners and festival greetings.
// Visibility is computed at request time from status and the start and end dates (UTC),
// so scheduled content appears and expires on time without a background job.

export const BANNER_CATEGORIES = ["HOMEPAGE_HERO", "FESTIVAL", "PROMOTIONAL", "COLLECTION", "NEW_ARRIVAL", "SPECIAL_OCCASION"];
export const BANNER_ALIGNMENTS = ["LEFT", "CENTER", "RIGHT"];
export const BANNER_POSITIONS = ["TOP", "CENTER", "BOTTOM"];
export const BANNER_GRADIENTS = ["NONE", "BOTTOM", "LEFT"];
export const PUBLISH_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"];
export const HOMEPAGE_KEYS = ["ABOUT", "WORKSHOP", "TRENDING", "PRIVATE_VIEWING", "VALUES", "SHOWROOM"];

const HEX = /^#[0-9a-fA-F]{6}$/;

// ---------- Validation helpers ----------

function cleanText(value, max) {
  if (value === undefined || value === null) return null;
  // Plain text only: control characters are removed. The website renders it as text, never as HTML.
  const text = String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
  return text || null;
}

function requiredText(value, max, label) {
  const text = cleanText(value, max);
  if (!text) throw new AppError(400, `Please enter ${label}.`);
  return text;
}

// Links must be a site path or a secure/regular web address. javascript: and other schemes are refused.
function cleanLink(value) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const link = String(value).trim().slice(0, 500);
  const allowed = (link.startsWith("/") && !link.startsWith("//")) || /^https?:\/\/[^\s]+$/i.test(link);
  if (!allowed) throw new AppError(400, "Links must start with / (for a page on this website) or https://.");
  return link;
}

function cleanColor(value, fallback, label) {
  if (value === undefined) return fallback;
  if (!HEX.test(String(value))) throw new AppError(400, `${label} must be a colour such as #1A1A1A.`);
  return String(value).toUpperCase();
}

function cleanInt(value, min, max, fallback, label) {
  if (value === undefined || value === null || value === "") return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new AppError(400, `${label} must be a whole number from ${min} to ${max}.`);
  }
  return number;
}

function cleanEnum(value, options, fallback, label) {
  if (value === undefined || value === null || value === "") return fallback;
  const item = String(value).toUpperCase();
  if (!options.includes(item)) throw new AppError(400, `Please choose a valid ${label}.`);
  return item;
}

function cleanDate(value, label) {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) throw new AppError(400, `${label} must be a valid date and time.`);
  return date;
}

function assertWindow(startsAt, endsAt) {
  if (startsAt && endsAt && endsAt <= startsAt) throw new AppError(400, "The end date must be after the start date.");
}

async function assertMediaExists(id) {
  if (!id) return null;
  const media = await prisma.mediaAsset.findUnique({ where: { id: String(id) }, select: { id: true, deletedAt: true } });
  if (!media || media.deletedAt) throw new AppError(400, "The selected image could not be found in the Media Library.");
  return String(id);
}

// Visibility rule shared by every public read: published, started, and not yet expired.
export function visibleWhere(now = new Date()) {
  return {
    status: "PUBLISHED",
    AND: [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
    ],
  };
}

// Festivals always have both dates, so their window is a plain range.
export function festivalVisibleWhere(now = new Date()) {
  return { status: "PUBLISHED", startsAt: { lte: now }, endsAt: { gt: now } };
}

// What the admin sees: Draft, Archived, Scheduled (published for later), Live, or Expired.
export function liveState(row, now = new Date()) {
  if (row.status === "DRAFT") return "DRAFT";
  if (row.status === "ARCHIVED") return "ARCHIVED";
  if (row.startsAt && row.startsAt > now) return "SCHEDULED";
  if (row.endsAt && row.endsAt <= now) return "EXPIRED";
  return "LIVE";
}

function imageShape(mediaId, media) {
  return mediaId && media && !media.deletedAt ? { id: mediaId, ...mediaUrls({ id: mediaId, version: media.version }), altText: media.altText } : null;
}

// ---------- Usage registration (used by the Media Library delete guard) ----------

registerMediaUsage("Banner background", (id) => prisma.banner.count({ where: { backgroundMediaId: id } }));
registerMediaUsage("Festival background", (id) => prisma.festival.count({ where: { backgroundMediaId: id } }));
registerMediaUsage("Homepage section image", (id) => prisma.homepageSection.count({ where: { mediaId: id } }));
registerMediaUsage("Homepage item image", (id) => prisma.homepageItem.count({ where: { mediaId: id } }));

// ---------- Banners ----------

const BANNER_INCLUDE = { backgroundMedia: { select: { id: true, version: true, altText: true, deletedAt: true } } };

function bannerShape(row, now = new Date()) {
  return {
    id: row.id,
    internalName: row.internalName,
    category: row.category,
    status: row.status,
    liveState: liveState(row, now),
    eyebrow: row.eyebrow,
    heading: row.heading,
    subheading: row.subheading,
    message: row.message,
    ctaLabel: row.ctaLabel,
    ctaUrl: row.ctaUrl,
    background: imageShape(row.backgroundMediaId, row.backgroundMedia),
    textColor: row.textColor,
    backgroundColor: row.backgroundColor,
    headingSize: row.headingSize,
    subheadingSize: row.subheadingSize,
    fontWeight: row.fontWeight,
    alignment: row.alignment,
    verticalPosition: row.verticalPosition,
    overlayColor: row.overlayColor,
    overlayOpacity: row.overlayOpacity,
    gradient: row.gradient,
    heightDesktop: row.heightDesktop,
    heightMobile: row.heightMobile,
    priority: row.priority,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    publishedAt: row.publishedAt,
    updatedAt: row.updatedAt,
  };
}

async function bannerData(body, existing = null) {
  const pick = (key, fn) => (body[key] !== undefined ? fn() : existing?.[key]);
  const data = {};
  if (body.internalName !== undefined || !existing) data.internalName = requiredText(body.internalName ?? body.heading, 150, "an internal name");
  if (body.category !== undefined || !existing) data.category = cleanEnum(body.category, BANNER_CATEGORIES, "PROMOTIONAL", "banner category");
  if (body.heading !== undefined || !existing) data.heading = requiredText(body.heading, 160, "a heading");
  if (body.eyebrow !== undefined) data.eyebrow = cleanText(body.eyebrow, 80);
  if (body.subheading !== undefined) data.subheading = cleanText(body.subheading, 300);
  if (body.message !== undefined) data.message = cleanText(body.message, 600);
  if (body.ctaLabel !== undefined) data.ctaLabel = cleanText(body.ctaLabel, 60);
  if (body.ctaUrl !== undefined) data.ctaUrl = cleanLink(body.ctaUrl);
  if (body.backgroundMediaId !== undefined) data.backgroundMediaId = body.backgroundMediaId ? await assertMediaExists(body.backgroundMediaId) : null;
  data.textColor = cleanColor(body.textColor, existing?.textColor ?? "#FFFFFF", "Text colour");
  data.backgroundColor = cleanColor(body.backgroundColor, existing?.backgroundColor ?? "#1A1A1A", "Background colour");
  data.overlayColor = cleanColor(body.overlayColor, existing?.overlayColor ?? "#000000", "Overlay colour");
  data.headingSize = cleanInt(body.headingSize, 16, 120, existing?.headingSize ?? 48, "Heading size");
  data.subheadingSize = cleanInt(body.subheadingSize, 10, 60, existing?.subheadingSize ?? 18, "Subheading size");
  data.fontWeight = cleanInt(body.fontWeight, 300, 800, existing?.fontWeight ?? 600, "Font weight");
  data.alignment = cleanEnum(body.alignment, BANNER_ALIGNMENTS, existing?.alignment ?? "CENTER", "alignment");
  data.verticalPosition = cleanEnum(body.verticalPosition, BANNER_POSITIONS, existing?.verticalPosition ?? "CENTER", "vertical position");
  data.overlayOpacity = cleanInt(body.overlayOpacity, 0, 90, existing?.overlayOpacity ?? 35, "Overlay opacity");
  data.gradient = cleanEnum(body.gradient, BANNER_GRADIENTS, existing?.gradient ?? "NONE", "gradient");
  data.heightDesktop = cleanInt(body.heightDesktop, 200, 900, existing?.heightDesktop ?? 520, "Desktop height");
  data.heightMobile = cleanInt(body.heightMobile, 200, 900, existing?.heightMobile ?? 420, "Mobile height");
  data.priority = cleanInt(body.priority, -999, 999, existing?.priority ?? 0, "Priority");
  if (body.startsAt !== undefined) data.startsAt = cleanDate(body.startsAt, "Start date");
  if (body.endsAt !== undefined) data.endsAt = cleanDate(body.endsAt, "End date");
  assertWindow(pick("startsAt", () => data.startsAt), pick("endsAt", () => data.endsAt));
  return data;
}

export async function listBanners({ category, status } = {}) {
  const where = {};
  if (category && BANNER_CATEGORIES.includes(category)) where.category = category;
  if (status && PUBLISH_STATUSES.includes(status)) where.status = status;
  const rows = await prisma.banner.findMany({ where, orderBy: [{ priority: "desc" }, { updatedAt: "desc" }], include: BANNER_INCLUDE });
  const now = new Date();
  return rows.map((row) => bannerShape(row, now));
}

export async function getBanner(id) {
  const row = await prisma.banner.findUnique({ where: { id }, include: BANNER_INCLUDE });
  if (!row) throw new AppError(404, "Banner not found.");
  return bannerShape(row);
}

export async function createBanner(body, admin, ipAddress) {
  const data = await bannerData(body);
  data.status = cleanEnum(body.status, PUBLISH_STATUSES, "DRAFT", "status");
  if (data.status === "PUBLISHED") data.publishedAt = new Date();
  data.createdById = admin.id;
  data.updatedById = admin.id;
  const row = await prisma.banner.create({ data, include: BANNER_INCLUDE });
  await logActivity({ adminId: admin.id, action: "banner.created", module: "banners", recordId: row.id, summary: row.internalName, ipAddress });
  return bannerShape(row);
}

export async function updateBanner(id, body, admin, ipAddress) {
  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "Banner not found.");
  const data = await bannerData(body, existing);
  data.updatedById = admin.id;
  const row = await prisma.banner.update({ where: { id }, data, include: BANNER_INCLUDE });
  await logActivity({ adminId: admin.id, action: "banner.updated", module: "banners", recordId: id, summary: Object.keys(data).join(", "), ipAddress });
  return bannerShape(row);
}

export async function setBannerStatus(id, status, admin, ipAddress) {
  const next = cleanEnum(status, PUBLISH_STATUSES, null, "status");
  if (!next) throw new AppError(400, "Please choose Draft, Published or Archived.");
  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "Banner not found.");
  const row = await prisma.banner.update({
    where: { id },
    data: { status: next, publishedAt: next === "PUBLISHED" ? existing.publishedAt ?? new Date() : existing.publishedAt, updatedById: admin.id },
    include: BANNER_INCLUDE,
  });
  await logActivity({ adminId: admin.id, action: `banner.${next.toLowerCase()}`, module: "banners", recordId: id, summary: row.internalName, ipAddress });
  return bannerShape(row);
}

export async function duplicateBanner(id, admin, ipAddress) {
  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "Banner not found.");
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, ...rest } = existing;
  const row = await prisma.banner.create({
    data: { ...rest, internalName: `${existing.internalName} (copy)`.slice(0, 150), status: "DRAFT", startsAt: null, endsAt: null, publishedAt: null, createdById: admin.id, updatedById: admin.id },
    include: BANNER_INCLUDE,
  });
  await logActivity({ adminId: admin.id, action: "banner.duplicated", module: "banners", recordId: row.id, summary: row.internalName, ipAddress });
  return bannerShape(row);
}

export async function deleteBanner(id, admin, ipAddress) {
  const existing = await prisma.banner.findUnique({ where: { id }, select: { id: true, internalName: true } });
  if (!existing) throw new AppError(404, "Banner not found.");
  await prisma.banner.delete({ where: { id } });
  await logActivity({ adminId: admin.id, action: "banner.deleted", module: "banners", recordId: id, summary: existing.internalName, ipAddress });
}

// ---------- Festival greetings ----------

const FESTIVAL_INCLUDE = { backgroundMedia: { select: { id: true, version: true, altText: true, deletedAt: true } } };

function festivalShape(row, now = new Date()) {
  return {
    id: row.id,
    name: row.name,
    headline: row.headline,
    subheading: row.subheading,
    greeting: row.greeting,
    ctaLabel: row.ctaLabel,
    ctaUrl: row.ctaUrl,
    status: row.status,
    liveState: liveState(row, now),
    background: imageShape(row.backgroundMediaId, row.backgroundMedia),
    textColor: row.textColor,
    backgroundColor: row.backgroundColor,
    overlayOpacity: row.overlayOpacity,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    priority: row.priority,
    updatedAt: row.updatedAt,
  };
}

async function festivalData(body, existing = null) {
  const data = {};
  if (body.name !== undefined || !existing) data.name = requiredText(body.name, 100, "the festival name");
  if (body.headline !== undefined || !existing) data.headline = requiredText(body.headline, 160, "a headline");
  if (body.subheading !== undefined) data.subheading = cleanText(body.subheading, 300);
  if (body.greeting !== undefined) data.greeting = cleanText(body.greeting, 600);
  if (body.ctaLabel !== undefined) data.ctaLabel = cleanText(body.ctaLabel, 60);
  if (body.ctaUrl !== undefined) data.ctaUrl = cleanLink(body.ctaUrl);
  if (body.backgroundMediaId !== undefined) data.backgroundMediaId = body.backgroundMediaId ? await assertMediaExists(body.backgroundMediaId) : null;
  data.textColor = cleanColor(body.textColor, existing?.textColor ?? "#FFFFFF", "Text colour");
  data.backgroundColor = cleanColor(body.backgroundColor, existing?.backgroundColor ?? "#1A1A1A", "Background colour");
  data.overlayOpacity = cleanInt(body.overlayOpacity, 0, 90, existing?.overlayOpacity ?? 35, "Overlay opacity");
  data.priority = cleanInt(body.priority, -999, 999, existing?.priority ?? 0, "Priority");
  if (body.startsAt !== undefined || !existing) {
    data.startsAt = cleanDate(body.startsAt ?? existing?.startsAt, "Start date");
    if (!data.startsAt) throw new AppError(400, "Please choose when the greeting starts.");
  }
  if (body.endsAt !== undefined || !existing) {
    data.endsAt = cleanDate(body.endsAt ?? existing?.endsAt, "End date");
    if (!data.endsAt) throw new AppError(400, "Please choose when the greeting ends.");
  }
  assertWindow(data.startsAt ?? existing?.startsAt, data.endsAt ?? existing?.endsAt);
  return data;
}

export async function listFestivals() {
  const rows = await prisma.festival.findMany({ orderBy: [{ startsAt: "desc" }], include: FESTIVAL_INCLUDE });
  const now = new Date();
  return rows.map((row) => festivalShape(row, now));
}

export async function getFestival(id) {
  const row = await prisma.festival.findUnique({ where: { id }, include: FESTIVAL_INCLUDE });
  if (!row) throw new AppError(404, "Festival greeting not found.");
  return festivalShape(row);
}

export async function createFestival(body, admin, ipAddress) {
  const data = await festivalData(body);
  data.status = cleanEnum(body.status, PUBLISH_STATUSES, "DRAFT", "status");
  data.createdById = admin.id;
  data.updatedById = admin.id;
  const row = await prisma.festival.create({ data, include: FESTIVAL_INCLUDE });
  await logActivity({ adminId: admin.id, action: "festival.created", module: "festivals", recordId: row.id, summary: row.name, ipAddress });
  return festivalShape(row);
}

export async function updateFestival(id, body, admin, ipAddress) {
  const existing = await prisma.festival.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "Festival greeting not found.");
  const data = await festivalData(body, existing);
  data.updatedById = admin.id;
  const row = await prisma.festival.update({ where: { id }, data, include: FESTIVAL_INCLUDE });
  await logActivity({ adminId: admin.id, action: "festival.updated", module: "festivals", recordId: id, summary: Object.keys(data).join(", "), ipAddress });
  return festivalShape(row);
}

export async function setFestivalStatus(id, status, admin, ipAddress) {
  const next = cleanEnum(status, PUBLISH_STATUSES, null, "status");
  if (!next) throw new AppError(400, "Please choose Draft, Published or Archived.");
  const existing = await prisma.festival.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!existing) throw new AppError(404, "Festival greeting not found.");
  const row = await prisma.festival.update({ where: { id }, data: { status: next, updatedById: admin.id }, include: FESTIVAL_INCLUDE });
  await logActivity({ adminId: admin.id, action: `festival.${next.toLowerCase()}`, module: "festivals", recordId: id, summary: existing.name, ipAddress });
  return festivalShape(row);
}

export async function deleteFestival(id, admin, ipAddress) {
  const existing = await prisma.festival.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!existing) throw new AppError(404, "Festival greeting not found.");
  await prisma.festival.delete({ where: { id } });
  await logActivity({ adminId: admin.id, action: "festival.deleted", module: "festivals", recordId: id, summary: existing.name, ipAddress });
}

// ---------- Homepage sections ----------

const DEFAULT_SECTIONS = {
  ABOUT: {
    displayOrder: 1,
    eyebrow: "OUR WORLD",
    heading: "Where timeless fabrics meet contemporary expression.",
    body: "Shubham Fabrics brings together quality textiles, thoughtful design, and Indian craftsmanship to create pieces that celebrate tradition and inspire modern living. We believe authentic textiles carry a living heritage of handlooms, dyes, and tactile elegance.",
    ctaLabel: "Learn More",
    ctaUrl: "/about-us",
  },
  WORKSHOP: {
    displayOrder: 2,
    eyebrow: "INSIDE THE WORKSHOP",
    heading: "Crafted by hand, finished with precision.",
    ctaLabel: "Meet Our Story",
    ctaUrl: "/about-us",
    items: [
      { label: "The Atelier", caption: "Hands that finish every piece", imagePath: "/workshop/team-at-work-tables.jpg", title: "Artisans working at long tables on embroidered fabric" },
      { label: "Hand Detailing", caption: "Sequin work, placed one by one", imagePath: "/workshop/sequin-placement-detail.jpg", title: "Close-up of hands placing sequins on a white fabric" },
      { label: "Machine Embroidery", caption: "Precision stitching at scale", imagePath: "/workshop/embroidery-machine-heads.jpg", title: "Multi-head embroidery machines stitching across a frame" },
    ],
  },
  TRENDING: {
    displayOrder: 3,
    eyebrow: "TRENDING NOW",
    heading: "The Looks everyone is asking for.",
    ctaLabel: "View All Looks",
    ctaUrl: "/looks",
  },
  PRIVATE_VIEWING: {
    displayOrder: 4,
    eyebrow: "PRIVATE VIEWING",
    heading: "See the fabrics in your own hands.",
    body: "Book a private viewing at our Sector-57 showroom in Noida, and our team will bring out the Looks and fabrics you are considering.",
    ctaLabel: "Book a Private Viewing",
    ctaUrl: null, // opens the enquiry form
  },
  VALUES: {
    displayOrder: 5,
    eyebrow: "CRAFTED WITH PURPOSE",
    items: [
      { title: "Premium Quality Fabrics", caption: "Carefully sourced natural yarns, masterfully woven cottons, lustrous silks, and airy georgettes." },
      { title: "Authentic Craftsmanship", caption: "Honoring traditional Indian embroidery, hand-block artistry, and bespoke tailoring nuances." },
      { title: "Timeless Designs", caption: "Silhouettes designed to transcend fleeting trends with enduring grace and understated luxury." },
      { title: "Thoughtful Details", caption: "From fabric drape to finishing stitches, every nuance is executed with uncompromising precision." },
    ],
  },
  SHOWROOM: {
    displayOrder: 6,
    eyebrow: "VISIT OUR DIGITAL SHOWROOM & NOIDA LOCATION",
    heading: "Experience the Fabrics in Person",
    body: "Our showroom in Sector-57, Noida welcomes bespoke enquiries, bulk textile sourcing inquiries, and appointments.",
    ctaLabel: "Showroom Location & Directions",
    ctaUrl: "/contact",
  },
};

// Creates any missing homepage sections and their default items. Safe to run repeatedly; existing content is never overwritten.
export async function ensureHomepageDefaults() {
  if ((await prisma.homepageSection.count()) === HOMEPAGE_KEYS.length) return;
  for (const key of HOMEPAGE_KEYS) {
    const def = DEFAULT_SECTIONS[key];
    const section = await prisma.homepageSection.upsert({
      where: { key },
      update: {},
      create: {
        key,
        displayOrder: def.displayOrder,
        eyebrow: def.eyebrow ?? null,
        heading: def.heading ?? null,
        body: def.body ?? null,
        ctaLabel: def.ctaLabel ?? null,
        ctaUrl: def.ctaUrl ?? null,
      },
    });
    if (def.items && (await prisma.homepageItem.count({ where: { sectionId: section.id } })) === 0) {
      await prisma.homepageItem.createMany({
        data: def.items.map((item, index) => ({ sectionId: section.id, displayOrder: index + 1, label: item.label ?? null, title: item.title ?? null, caption: item.caption ?? null, imagePath: item.imagePath ?? null })),
      });
    }
  }
}

const SECTION_INCLUDE = {
  media: { select: { id: true, version: true, altText: true, deletedAt: true } },
  items: {
    orderBy: [{ displayOrder: "asc" }],
    include: { media: { select: { id: true, version: true, altText: true, deletedAt: true } } },
  },
};

function itemShape(item) {
  return {
    id: item.id,
    enabled: item.enabled,
    displayOrder: item.displayOrder,
    label: item.label,
    title: item.title,
    caption: item.caption,
    imagePath: item.imagePath,
    image: imageShape(item.mediaId, item.media),
  };
}

function sectionShape(row) {
  return {
    id: row.id,
    key: row.key,
    enabled: row.enabled,
    displayOrder: row.displayOrder,
    eyebrow: row.eyebrow,
    heading: row.heading,
    body: row.body,
    ctaLabel: row.ctaLabel,
    ctaUrl: row.ctaUrl,
    image: imageShape(row.mediaId, row.media),
    items: row.items.map(itemShape),
    updatedAt: row.updatedAt,
  };
}

export async function listHomepageSections() {
  await ensureHomepageDefaults();
  const rows = await prisma.homepageSection.findMany({ orderBy: { displayOrder: "asc" }, include: SECTION_INCLUDE });
  return rows.map(sectionShape);
}

async function findSection(key) {
  await ensureHomepageDefaults();
  const row = await prisma.homepageSection.findUnique({ where: { key }, select: { id: true, key: true } });
  if (!row) throw new AppError(404, "Homepage section not found.");
  return row;
}

export async function updateHomepageSection(key, body, admin, ipAddress) {
  if (!HOMEPAGE_KEYS.includes(key)) throw new AppError(404, "Homepage section not found.");
  const section = await findSection(key);
  const data = {};
  if (body.enabled !== undefined) data.enabled = Boolean(body.enabled);
  if (body.eyebrow !== undefined) data.eyebrow = cleanText(body.eyebrow, 120);
  if (body.heading !== undefined) data.heading = cleanText(body.heading, 200);
  if (body.body !== undefined) data.body = cleanText(body.body, 2000);
  if (body.ctaLabel !== undefined) data.ctaLabel = cleanText(body.ctaLabel, 60);
  if (body.ctaUrl !== undefined) data.ctaUrl = cleanLink(body.ctaUrl);
  if (body.mediaId !== undefined) data.mediaId = body.mediaId ? await assertMediaExists(body.mediaId) : null;
  data.updatedById = admin.id;
  await prisma.homepageSection.update({ where: { id: section.id }, data });
  await logActivity({ adminId: admin.id, action: "homepage.section_updated", module: "homepage", recordId: section.id, summary: key, ipAddress });
  return (await listHomepageSections()).find((item) => item.key === key);
}

// keys: every homepage section key, in the order they should appear.
export async function reorderHomepageSections(keys, admin, ipAddress) {
  if (!Array.isArray(keys) || keys.length !== HOMEPAGE_KEYS.length || new Set(keys).size !== keys.length || keys.some((k) => !HOMEPAGE_KEYS.includes(k))) {
    throw new AppError(400, "Please provide every homepage section once, in order.");
  }
  await ensureHomepageDefaults();
  await prisma.$transaction(keys.map((key, index) => prisma.homepageSection.update({ where: { key }, data: { displayOrder: index + 1, updatedById: admin.id } })));
  await logActivity({ adminId: admin.id, action: "homepage.reordered", module: "homepage", summary: keys.join(", "), ipAddress });
  return listHomepageSections();
}

async function itemData(body, existing = null) {
  const data = {};
  if (body.enabled !== undefined) data.enabled = Boolean(body.enabled);
  if (body.displayOrder !== undefined) data.displayOrder = cleanInt(body.displayOrder, 0, 9999, existing?.displayOrder ?? 0, "Display order");
  if (body.label !== undefined) data.label = cleanText(body.label, 80);
  if (body.title !== undefined) data.title = cleanText(body.title, 200);
  if (body.caption !== undefined) data.caption = cleanText(body.caption, 500);
  if (body.imagePath !== undefined) {
    const path = cleanText(body.imagePath, 300);
    if (path && !(path.startsWith("/") && !path.startsWith("//"))) throw new AppError(400, "Image paths must start with /.");
    data.imagePath = path;
  }
  if (body.mediaId !== undefined) data.mediaId = body.mediaId ? await assertMediaExists(body.mediaId) : null;
  return data;
}

export async function addHomepageItem(key, body, admin, ipAddress) {
  if (!HOMEPAGE_KEYS.includes(key)) throw new AppError(404, "Homepage section not found.");
  const section = await findSection(key);
  const count = await prisma.homepageItem.count({ where: { sectionId: section.id } });
  if (count >= 12) throw new AppError(400, "A section can have at most 12 items.");
  const data = await itemData({ displayOrder: count + 1, ...body });
  const item = await prisma.homepageItem.create({ data: { ...data, sectionId: section.id } });
  await logActivity({ adminId: admin.id, action: "homepage.item_added", module: "homepage", recordId: item.id, summary: key, ipAddress });
  return itemShape(await prisma.homepageItem.findUnique({ where: { id: item.id }, include: { media: { select: { id: true, version: true, altText: true, deletedAt: true } } } }));
}

export async function updateHomepageItem(id, body, admin, ipAddress) {
  const existing = await prisma.homepageItem.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "Item not found.");
  const data = await itemData(body, existing);
  await prisma.homepageItem.update({ where: { id }, data });
  await logActivity({ adminId: admin.id, action: "homepage.item_updated", module: "homepage", recordId: id, ipAddress });
  return itemShape(await prisma.homepageItem.findUnique({ where: { id }, include: { media: { select: { id: true, version: true, altText: true, deletedAt: true } } } }));
}

export async function deleteHomepageItem(id, admin, ipAddress) {
  const existing = await prisma.homepageItem.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AppError(404, "Item not found.");
  await prisma.homepageItem.delete({ where: { id } });
  await logActivity({ adminId: admin.id, action: "homepage.item_deleted", module: "homepage", recordId: id, ipAddress });
}

// ---------- Public homepage payload ----------

// Everything the homepage needs in one request. Only visible content is returned.
export async function publicHomepage(now = new Date()) {
  await ensureHomepageDefaults();
  const [sections, banners, festivals] = await Promise.all([
    prisma.homepageSection.findMany({ where: { enabled: true }, orderBy: { displayOrder: "asc" }, include: SECTION_INCLUDE }),
    prisma.banner.findMany({ where: visibleWhere(now), orderBy: [{ priority: "desc" }, { publishedAt: "desc" }], include: BANNER_INCLUDE }),
    prisma.festival.findMany({ where: festivalVisibleWhere(now), orderBy: [{ priority: "desc" }, { startsAt: "desc" }], take: 1, include: FESTIVAL_INCLUDE }),
  ]);
  return {
    festival: festivals[0] ? festivalShape(festivals[0], now) : null,
    banners: banners.map((row) => bannerShape(row, now)),
    sections: sections
      .map(sectionShape)
      .map((section) => ({ ...section, items: section.items.filter((item) => item.enabled) })),
  };
}

// Dashboard counts used by the CMS overview.
export async function cmsSummary(now = new Date()) {
  const [bannersPublished, bannersDraft, festivalsActive, festivalsScheduled, sectionsOn] = await Promise.all([
    prisma.banner.count({ where: visibleWhere(now) }),
    prisma.banner.count({ where: { status: "DRAFT" } }),
    prisma.festival.count({ where: festivalVisibleWhere(now) }),
    prisma.festival.count({ where: { status: "PUBLISHED", startsAt: { gt: now } } }),
    prisma.homepageSection.count({ where: { enabled: true } }),
  ]);
  return { bannersLive: bannersPublished, bannersDraft, festivalsLive: festivalsActive, festivalsScheduled, homepageSectionsOn: sectionsOn };
}
