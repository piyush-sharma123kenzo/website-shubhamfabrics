import crypto from "node:crypto";
import sharp from "sharp";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { logActivity } from "../lib/activity.js";

// Media Library. Images are stored in PostgreSQL, so they survive restarts and redeploys.
// Only JPG, PNG and WEBP are accepted, checked by their file signature and by decoding the image.
// SVG and video are not accepted in this version.

export const MEDIA_CATEGORIES = ["GENERAL", "BACKGROUND", "PRODUCT", "COLLECTION", "FESTIVAL", "PROMOTIONAL", "GALLERY"];
export const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
export const MAX_MEDIA_FILES = 30;
export const MAX_MEDIA_BATCH_BYTES = 100 * 1024 * 1024; // all files in one request together
const FULL_MAX_EDGE = 2400;
const THUMB_MAX_EDGE = 640;
const MAX_INPUT_PIXELS = 80_000_000;

// Modules that reference a media item (banners, homepage sections, festivals, galleries...) register a
// counter here. Deleting an item that is still referenced is refused until those references are removed.
const usageSources = [];
export function registerMediaUsage(label, countFor) {
  usageSources.push({ label, countFor });
}

export function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

export function mediaUrls(item) {
  return {
    full: `/api/media/${item.id}/${item.version}/full`,
    thumb: `/api/media/${item.id}/${item.version}/thumb`,
  };
}

function withUrls(item) {
  return { ...item, ...mediaUrls(item) };
}

const MEDIA_SELECT = {
  id: true,
  imageName: true,
  title: true,
  description: true,
  altText: true,
  category: true,
  mimeType: true,
  fileSize: true,
  width: true,
  height: true,
  sha256: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
};

// Validates one upload and produces the stored versions. Throws before anything is written.
export async function processMediaFile(file) {
  if (!file || !file.buffer) throw new AppError(400, "One of the files could not be read.");
  const name = String(file.originalname || "image").slice(0, 200);
  if (file.size > MAX_MEDIA_BYTES) throw new AppError(400, `"${name}" is larger than 25 MB.`);
  const detected = detectImageType(file.buffer);
  if (!detected) throw new AppError(400, `"${name}" is not a JPG, PNG or WebP image.`);
  // The declared type must match the actual contents, so a renamed or mislabelled file is refused.
  if (file.mimetype && file.mimetype !== detected) {
    throw new AppError(400, `"${name}" does not match its file type.`);
  }

  let meta;
  try {
    meta = await sharp(file.buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    throw new AppError(400, `"${name}" could not be read as an image.`);
  }
  if (!meta.width || !meta.height) throw new AppError(400, `"${name}" has no readable dimensions.`);
  const expectedFormat = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" }[detected];
  if (meta.format !== expectedFormat) throw new AppError(400, `"${name}" does not match its file type.`);

  // Auto-rotate from EXIF, drop metadata (location and camera data), and keep quality high.
  const pipeline = () => sharp(file.buffer, { limitInputPixels: MAX_INPUT_PIXELS }).rotate();
  const full = await pipeline()
    .resize({ width: FULL_MAX_EDGE, height: FULL_MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88 })
    .toBuffer({ resolveWithObject: true });
  const thumb = await pipeline()
    .resize({ width: THUMB_MAX_EDGE, height: THUMB_MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  return {
    imageName: name,
    mimeType: "image/webp",
    fileSize: full.data.length,
    width: full.info.width,
    height: full.info.height,
    imageData: full.data,
    thumbData: thumb,
    sha256: crypto.createHash("sha256").update(file.buffer).digest("hex"),
  };
}

function cleanText(value, max) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim().slice(0, max);
  return text || null;
}

export function cleanCategory(value, fallback = "GENERAL") {
  if (value === undefined || value === null || value === "") return fallback;
  const category = String(value).toUpperCase();
  if (!MEDIA_CATEGORIES.includes(category)) throw new AppError(400, "Please choose a valid media category.");
  return category;
}

// Uploads several files. Files already in the library (same content) are not stored twice.
export async function uploadMedia(files, details, admin, ipAddress) {
  if (!Array.isArray(files) || files.length === 0) throw new AppError(400, "Please choose at least one image.");
  if (files.length > MAX_MEDIA_FILES) throw new AppError(400, `Upload at most ${MAX_MEDIA_FILES} images at a time.`);
  // Checked before any file is decoded, so a large batch is refused cheaply.
  const totalBytes = files.reduce((sum, file) => sum + (file?.size || 0), 0);
  if (totalBytes > MAX_MEDIA_BATCH_BYTES) {
    throw new AppError(400, "This batch is larger than 100 MB in total. Upload fewer images at a time.");
  }

  const processed = [];
  for (const file of files) processed.push(await processMediaFile(file));

  const created = [];
  const duplicates = [];
  for (const item of processed) {
    const existing = await prisma.mediaAsset.findUnique({ where: { sha256: item.sha256 }, select: MEDIA_SELECT });
    if (existing) {
      if (existing.deletedAt) {
        // The same file was deleted earlier: restore it instead of storing it again.
        const restored = await prisma.mediaAsset.update({
          where: { id: existing.id },
          data: { deletedAt: null, category: cleanCategory(details.category, existing.category), title: cleanText(details.title, 200) ?? existing.title, description: cleanText(details.description, 2000) ?? existing.description, altText: cleanText(details.altText, 300) ?? existing.altText },
          select: MEDIA_SELECT,
        });
        created.push(withUrls(restored));
        await logActivity({ adminId: admin.id, action: "media.restored", module: "media", recordId: restored.id, summary: restored.imageName, ipAddress });
      } else {
        duplicates.push(withUrls(existing));
      }
      continue;
    }
    try {
      const row = await prisma.mediaAsset.create({
        data: {
          ...item,
          category: cleanCategory(details.category),
          title: cleanText(details.title, 200),
          description: cleanText(details.description, 2000),
          altText: cleanText(details.altText, 300),
          uploadedById: admin.id,
        },
        select: MEDIA_SELECT,
      });
      created.push(withUrls(row));
      await logActivity({ adminId: admin.id, action: "media.uploaded", module: "media", recordId: row.id, summary: row.imageName, ipAddress });
    } catch (error) {
      // Another request stored the same file between the check above and this insert.
      if (!isUniqueViolation(error)) throw error;
      const winner = await prisma.mediaAsset.findUnique({ where: { sha256: item.sha256 }, select: MEDIA_SELECT });
      if (winner) duplicates.push(withUrls(winner));
    }
  }
  return { created, duplicates };
}

// Replaces the picture but keeps the same item, so every place that uses it shows the new image.
// The version number changes, so browsers and CDNs fetch the new file.
export async function replaceMedia(id, file, admin, ipAddress) {
  const current = await prisma.mediaAsset.findUnique({ where: { id }, select: { id: true, deletedAt: true } });
  if (!current || current.deletedAt) throw new AppError(404, "Image not found.");
  const item = await processMediaFile(file);
  const clash = await prisma.mediaAsset.findUnique({ where: { sha256: item.sha256 }, select: { id: true } });
  if (clash && clash.id !== id) throw new AppError(409, "This exact image is already in the Media Library. Use that item instead.");
  let row;
  try {
    row = await prisma.mediaAsset.update({
      where: { id },
      data: { ...item, version: { increment: 1 } },
      select: MEDIA_SELECT,
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError(409, "This exact image is already in the Media Library. Use that item instead.");
    throw error;
  }
  await logActivity({ adminId: admin.id, action: "media.replaced", module: "media", recordId: id, summary: row.imageName, ipAddress });
  return withUrls(row);
}

function isUniqueViolation(error) {
  return error?.code === "P2002";
}

// Dates from the admin screen must be real dates; anything else is a clear 400, not a database error.
function parseDateParam(value, label) {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) throw new AppError(400, `"${label}" must be a valid date.`);
  return date;
}

export async function listMedia({ page = 1, pageSize = 40, q, category, from, to, includeDeleted = false } = {}) {
  const where = includeDeleted ? {} : { deletedAt: null };
  const fromDate = parseDateParam(from, "from");
  const toDate = parseDateParam(to, "to");
  if (q) where.imageName = { contains: String(q).slice(0, 200), mode: "insensitive" };
  if (category && MEDIA_CATEGORIES.includes(category)) where.category = category;
  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt.gte = fromDate;
    if (toDate) where.createdAt.lte = toDate;
  }
  const [total, items] = await Promise.all([
    prisma.mediaAsset.count({ where }),
    prisma.mediaAsset.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { createdAt: "desc" }, select: MEDIA_SELECT }),
  ]);
  return { total, page, pageSize, items: items.map(withUrls) };
}

export async function getMedia(id) {
  const item = await prisma.mediaAsset.findUnique({ where: { id }, select: MEDIA_SELECT });
  if (!item) throw new AppError(404, "Image not found.");
  return withUrls(item);
}

export async function updateMedia(id, body, admin, ipAddress) {
  const current = await prisma.mediaAsset.findUnique({ where: { id }, select: { id: true, deletedAt: true } });
  if (!current || current.deletedAt) throw new AppError(404, "Image not found.");
  const data = {};
  if (body.title !== undefined) data.title = cleanText(body.title, 200);
  if (body.description !== undefined) data.description = cleanText(body.description, 2000);
  if (body.altText !== undefined) data.altText = cleanText(body.altText, 300);
  if (body.category !== undefined) data.category = cleanCategory(body.category);
  const row = await prisma.mediaAsset.update({ where: { id }, data, select: MEDIA_SELECT });
  await logActivity({ adminId: admin.id, action: "media.updated", module: "media", recordId: id, summary: Object.keys(data).join(", "), ipAddress });
  return withUrls(row);
}

// Counts every place that uses this item. Empty means it is safe to delete.
export async function mediaUsage(id) {
  const uses = [];
  for (const source of usageSources) {
    const count = await source.countFor(id);
    if (count > 0) uses.push({ label: source.label, count });
  }
  return uses;
}

export async function deleteMedia(id, admin, ipAddress) {
  const item = await prisma.mediaAsset.findUnique({ where: { id }, select: { id: true, imageName: true, deletedAt: true } });
  if (!item || item.deletedAt) throw new AppError(404, "Image not found.");
  const uses = await mediaUsage(id);
  if (uses.length > 0) {
    const error = new AppError(409, "This image is still used on the website. Remove it from those places first, or replace it instead of deleting it.");
    error.details = { uses };
    throw error;
  }
  // Soft delete: the file stays recoverable by uploading the same image again.
  await prisma.mediaAsset.update({ where: { id }, data: { deletedAt: new Date() } });
  await logActivity({ adminId: admin.id, action: "media.deleted", module: "media", recordId: id, summary: item.imageName, ipAddress });
}

// Serves bytes. Deleted items are never served.
export async function getMediaBytes(id, variant) {
  if (!["full", "thumb"].includes(variant)) throw new AppError(404, "Image not found.");
  const item = await prisma.mediaAsset.findUnique({
    where: { id },
    select: { mimeType: true, deletedAt: true, imageData: variant === "full", thumbData: variant === "thumb" },
  });
  if (!item || item.deletedAt) throw new AppError(404, "Image not found.");
  return { data: variant === "full" ? item.imageData : item.thumbData, mimeType: item.mimeType };
}

export async function mediaSummary() {
  const [total, deleted, byCategory] = await Promise.all([
    prisma.mediaAsset.count({ where: { deletedAt: null } }),
    prisma.mediaAsset.count({ where: { deletedAt: { not: null } } }),
    prisma.mediaAsset.groupBy({ by: ["category"], where: { deletedAt: null }, _count: { _all: true } }),
  ]);
  return { total, deleted, byCategory: Object.fromEntries(byCategory.map((row) => [row.category, row._count._all])) };
}
