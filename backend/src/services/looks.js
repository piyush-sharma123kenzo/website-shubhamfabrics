import sharp from "sharp";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { logActivity } from "../lib/activity.js";

// Looks are curated photo collections. Image bytes live in PostgreSQL. Every image row belongs to one Look.

export const LOOK_COUNT = 21; // number of Look slots created by the seed script
const MAX_LOOK_NUMBER = 9999; // admins can add Looks beyond the seeded slots
export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // original camera files can be ~20 MB
export const MAX_FILES_PER_UPLOAD = 30;
const MIN_DIMENSION = 800;
const FULL_MAX_EDGE = 1800;
const THUMB_MAX_EDGE = 720;

const PUBLIC_IMAGE_SELECT = {
  id: true,
  altText: true,
  width: true,
  height: true,
  isCoverImage: true,
  displayOrder: true,
};

export function slugForLook(lookNumber) {
  return `look-${lookNumber}`;
}

function assertLookNumber(lookNumber) {
  if (!Number.isInteger(lookNumber) || lookNumber < 1 || lookNumber > MAX_LOOK_NUMBER) {
    throw new AppError(400, `Look number must be a whole number from 1 to ${MAX_LOOK_NUMBER}.`);
  }
}

function imageUrls(image) {
  return {
    full: `/api/looks/images/${image.id}/full`,
    thumb: `/api/looks/images/${image.id}/thumb`,
  };
}

function withUrls(image) {
  return { ...image, ...imageUrls(image) };
}

// Creates the 20 Look slots once. Existing Looks are never overwritten.
export async function seedLookSlots() {
  const data = Array.from({ length: LOOK_COUNT }, (_, index) => ({
    lookNumber: index + 1,
    title: `Look ${index + 1}`,
    slug: slugForLook(index + 1),
    displayOrder: index + 1,
  }));
  const result = await prisma.look.createMany({ data, skipDuplicates: true });
  return result.count;
}

// ---------- Public reads: published content only ----------

export async function listPublishedLooks({ featuredOnly = false } = {}) {
  const looks = await prisma.look.findMany({
    where: { isPublished: true, ...(featuredOnly ? { isFeatured: true } : {}) },
    orderBy: [{ displayOrder: "asc" }, { lookNumber: "asc" }],
    select: {
      id: true,
      lookNumber: true,
      title: true,
      slug: true,
      description: true,
      isFeatured: true,
      images: { where: { isCoverImage: true }, select: PUBLIC_IMAGE_SELECT, take: 1 },
      _count: { select: { images: true } },
    },
  });
  return looks.map((look) => ({
    id: look.id,
    lookNumber: look.lookNumber,
    title: look.title,
    slug: look.slug,
    description: look.description,
    isFeatured: look.isFeatured,
    imageCount: look._count.images,
    cover: look.images[0] ? withUrls(look.images[0]) : null,
  }));
}

export async function getPublishedLookBySlug(slug) {
  const look = await prisma.look.findFirst({
    where: { slug, isPublished: true },
    select: {
      id: true,
      lookNumber: true,
      title: true,
      slug: true,
      description: true,
      images: { select: PUBLIC_IMAGE_SELECT, orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] },
    },
  });
  if (!look) throw new AppError(404, "That Look could not be found.");
  const neighbours = await prisma.look.findMany({
    where: { isPublished: true },
    orderBy: [{ displayOrder: "asc" }, { lookNumber: "asc" }],
    select: { lookNumber: true, title: true, slug: true },
  });
  const index = neighbours.findIndex((item) => item.slug === look.slug);
  return {
    ...look,
    images: look.images.map(withUrls),
    previous: index > 0 ? neighbours[index - 1] : null,
    next: index >= 0 && index < neighbours.length - 1 ? neighbours[index + 1] : null,
  };
}

// Serves image bytes. Public callers can only read images of published Looks.
export async function getImageBytes(imageId, variant, { publishedOnly }) {
  if (!["full", "thumb"].includes(variant)) throw new AppError(404, "Image not found.");
  const image = await prisma.lookImage.findUnique({
    where: { id: imageId },
    select: {
      id: true,
      mimeType: true,
      imageData: variant === "full",
      thumbData: variant === "thumb",
      look: { select: { isPublished: true } },
    },
  });
  if (!image || (publishedOnly && !image.look.isPublished)) throw new AppError(404, "Image not found.");
  const data = variant === "full" ? image.imageData : image.thumbData;
  return { data, mimeType: "image/webp" };
}

// ---------- Admin reads ----------

export async function looksSummary() {
  const [total, published, featured, images] = await Promise.all([
    prisma.look.count(),
    prisma.look.count({ where: { isPublished: true } }),
    prisma.look.count({ where: { isFeatured: true } }),
    prisma.lookImage.count(),
  ]);
  return { total, published, draft: total - published, featured, images };
}

export async function listAllLooks() {
  const looks = await prisma.look.findMany({
    orderBy: [{ displayOrder: "asc" }, { lookNumber: "asc" }],
    select: {
      id: true,
      lookNumber: true,
      title: true,
      slug: true,
      displayOrder: true,
      isFeatured: true,
      isPublished: true,
      images: { where: { isCoverImage: true }, select: PUBLIC_IMAGE_SELECT, take: 1 },
      _count: { select: { images: true } },
    },
  });
  return looks.map((look) => ({
    ...look,
    imageCount: look._count.images,
    cover: look.images[0] ? withUrls(look.images[0]) : null,
    images: undefined,
    _count: undefined,
  }));
}

export async function getLookForAdmin(id) {
  const look = await prisma.look.findUnique({
    where: { id },
    select: {
      id: true,
      lookNumber: true,
      title: true,
      slug: true,
      description: true,
      displayOrder: true,
      isFeatured: true,
      isPublished: true,
      images: { select: { ...PUBLIC_IMAGE_SELECT, imageName: true, fileSize: true }, orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] },
    },
  });
  if (!look) throw new AppError(404, "Look not found.");
  return { ...look, images: look.images.map(withUrls) };
}

// ---------- Look changes ----------

export async function createLook({ lookNumber, title, description }, admin, ipAddress) {
  const number = Number(lookNumber);
  assertLookNumber(number);
  const cleanTitle = String(title || "").trim().slice(0, 120) || `Look ${number}`;
  const existing = await prisma.look.findUnique({ where: { lookNumber: number } });
  if (existing) throw new AppError(409, `Look ${number} already exists.`);
  const look = await prisma.look.create({
    data: {
      lookNumber: number,
      title: cleanTitle,
      slug: slugForLook(number),
      description: cleanText(description, 2000),
      displayOrder: number,
    },
  });
  await logActivity({ adminId: admin.id, action: "look.created", module: "looks", recordId: look.id, summary: look.title, ipAddress });
  return look;
}

export async function updateLook(id, body, admin, ipAddress) {
  const look = await prisma.look.findUnique({ where: { id }, include: { _count: { select: { images: true } } } });
  if (!look) throw new AppError(404, "Look not found.");

  const data = {};
  if (body.title !== undefined) {
    data.title = String(body.title).trim().slice(0, 120);
    if (!data.title) throw new AppError(400, "Please enter a title for this Look.");
  }
  if (body.description !== undefined) data.description = cleanText(body.description, 2000);
  if (body.displayOrder !== undefined) {
    const order = Number(body.displayOrder);
    if (!Number.isInteger(order) || order < 0 || order > 9999) throw new AppError(400, "Display order must be a whole number.");
    data.displayOrder = order;
  }
  if (body.isFeatured !== undefined) data.isFeatured = Boolean(body.isFeatured);
  if (body.isPublished !== undefined) {
    const publish = Boolean(body.isPublished);
    if (publish && look._count.images === 0) {
      throw new AppError(400, "Add at least one image before publishing this Look.");
    }
    data.isPublished = publish;
  }

  const updated = await prisma.look.update({ where: { id }, data });
  await logActivity({ adminId: admin.id, action: "look.updated", module: "looks", recordId: id, summary: Object.keys(data).join(", "), ipAddress });
  return updated;
}

export async function deleteLook(id, admin, ipAddress) {
  const look = await prisma.look.findUnique({ where: { id } });
  if (!look) throw new AppError(404, "Look not found.");
  // LookImage rows are removed by the database cascade in the same statement.
  await prisma.look.delete({ where: { id } });
  await logActivity({ adminId: admin.id, action: "look.deleted", module: "looks", recordId: id, summary: look.title, ipAddress });
}

export async function reorderLooks(lookIds, admin, ipAddress) {
  const ids = assertIdList(lookIds, MAX_LOOK_NUMBER);
  const found = await prisma.look.findMany({ where: { id: { in: ids } }, select: { id: true } });
  if (found.length !== ids.length) throw new AppError(400, "One or more Looks could not be found.");
  await prisma.$transaction(ids.map((id, index) => prisma.look.update({ where: { id }, data: { displayOrder: index + 1 } })));
  await logActivity({ adminId: admin.id, action: "look.reordered", module: "looks", summary: `${ids.length} Looks`, ipAddress });
}

// ---------- Image changes ----------

function cleanText(value, max) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim().slice(0, max);
  return text || null;
}

function assertIdList(value, max) {
  if (!Array.isArray(value) || value.length === 0 || value.length > max) {
    throw new AppError(400, "Please provide a valid list of items.");
  }
  const ids = value.map((item) => String(item));
  if (new Set(ids).size !== ids.length) throw new AppError(400, "The list contains duplicate items.");
  return ids;
}

// Validates and converts one uploaded file. Throws before anything is written.
export async function processUpload(file) {
  if (!file || !file.buffer) throw new AppError(400, "One of the files could not be read.");
  if (!ALLOWED_MIME.includes(file.mimetype)) {
    throw new AppError(400, `"${file.originalname}" is not a JPG, PNG or WebP image.`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new AppError(400, `"${file.originalname}" is larger than 25 MB.`);
  }
  let meta;
  try {
    meta = await sharp(file.buffer, { limitInputPixels: 80_000_000 }).metadata();
  } catch {
    throw new AppError(400, `"${file.originalname}" could not be read as an image.`);
  }
  if (!meta.width || !meta.height) throw new AppError(400, `"${file.originalname}" has no readable dimensions.`);
  if (meta.width < MIN_DIMENSION || meta.height < MIN_DIMENSION) {
    throw new AppError(400, `"${file.originalname}" must be at least ${MIN_DIMENSION} pixels on each side.`);
  }

  const pipeline = () => sharp(file.buffer, { limitInputPixels: 80_000_000 }).rotate();
  const full = await pipeline().resize({ width: FULL_MAX_EDGE, height: FULL_MAX_EDGE, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  const thumb = await pipeline().resize({ width: THUMB_MAX_EDGE, height: THUMB_MAX_EDGE, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();

  return {
    imageName: String(file.originalname || "image").slice(0, 200),
    mimeType: "image/webp",
    fileSize: full.data.length,
    width: full.info.width,
    height: full.info.height,
    imageData: full.data,
    thumbData: thumb,
  };
}

// Adds images to a Look in one transaction. Either every file is saved or none is.
export async function addImages(lookId, files, admin, ipAddress) {
  if (!Array.isArray(files) || files.length === 0) throw new AppError(400, "Please choose at least one image.");
  if (files.length > MAX_FILES_PER_UPLOAD) throw new AppError(400, `Upload at most ${MAX_FILES_PER_UPLOAD} images at a time.`);
  const look = await prisma.look.findUnique({ where: { id: lookId }, select: { id: true, title: true } });
  if (!look) throw new AppError(404, "Look not found.");

  const processed = [];
  for (const file of files) processed.push(await processUpload(file));

  const created = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Look" WHERE id = ${lookId} FOR UPDATE`;
    const last = await tx.lookImage.aggregate({ where: { lookId }, _max: { displayOrder: true }, _count: { _all: true } });
    const hasCover = (await tx.lookImage.count({ where: { lookId, isCoverImage: true } })) > 0;
    const rows = [];
    for (let index = 0; index < processed.length; index++) {
      rows.push(
        await tx.lookImage.create({
          data: {
            ...processed[index],
            lookId,
            displayOrder: (last._max.displayOrder ?? 0) + index + 1,
            isCoverImage: !hasCover && index === 0,
          },
          select: { ...PUBLIC_IMAGE_SELECT, imageName: true, fileSize: true },
        }),
      );
    }
    return rows;
  }, { timeout: 60000 });

  await logActivity({ adminId: admin.id, action: "look.images_added", module: "looks", recordId: lookId, summary: `${created.length} image(s) for ${look.title}`, ipAddress });
  return created.map(withUrls);
}

export async function setCoverImage(imageId, admin, ipAddress) {
  const image = await prisma.lookImage.findUnique({ where: { id: imageId }, select: { id: true, lookId: true } });
  if (!image) throw new AppError(404, "Image not found.");
  await prisma.$transaction([
    prisma.lookImage.updateMany({ where: { lookId: image.lookId, isCoverImage: true }, data: { isCoverImage: false } }),
    prisma.lookImage.update({ where: { id: imageId }, data: { isCoverImage: true } }),
  ]);
  await logActivity({ adminId: admin.id, action: "look.cover_changed", module: "looks", recordId: image.lookId, ipAddress });
}

export async function reorderImages(lookId, imageIds, admin, ipAddress) {
  const ids = assertIdList(imageIds, 500);
  const images = await prisma.lookImage.findMany({ where: { lookId, id: { in: ids } }, select: { id: true } });
  if (images.length !== ids.length) throw new AppError(400, "Some images do not belong to this Look.");
  await prisma.$transaction(ids.map((id, index) => prisma.lookImage.update({ where: { id }, data: { displayOrder: index + 1 } })));
  await logActivity({ adminId: admin.id, action: "look.images_reordered", module: "looks", recordId: lookId, ipAddress });
}

export async function updateImageAlt(imageId, altText, admin, ipAddress) {
  const image = await prisma.lookImage.findUnique({ where: { id: imageId }, select: { id: true, lookId: true } });
  if (!image) throw new AppError(404, "Image not found.");
  await prisma.lookImage.update({ where: { id: imageId }, data: { altText: cleanText(altText, 300) } });
  await logActivity({ adminId: admin.id, action: "look.image_updated", module: "looks", recordId: image.lookId, ipAddress });
}

// Replacing creates a new row so cached old URLs are never served for the new picture.
// The new image keeps the old position and cover status.
export async function replaceImage(imageId, file, admin, ipAddress) {
  const old = await prisma.lookImage.findUnique({ where: { id: imageId } });
  if (!old) throw new AppError(404, "Image not found.");
  const processed = await processUpload(file);
  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.lookImage.create({
      data: {
        ...processed,
        lookId: old.lookId,
        altText: old.altText,
        displayOrder: old.displayOrder,
        isCoverImage: old.isCoverImage,
      },
      select: { ...PUBLIC_IMAGE_SELECT, imageName: true, fileSize: true },
    });
    await tx.lookImage.delete({ where: { id: old.id } });
    return created;
  }, { timeout: 60000 });
  await logActivity({ adminId: admin.id, action: "look.image_replaced", module: "looks", recordId: old.lookId, ipAddress });
  return withUrls(row);
}

// Deleting one image never deletes its Look. A replacement cover is chosen automatically.
export async function deleteImage(imageId, admin, ipAddress) {
  const image = await prisma.lookImage.findUnique({ where: { id: imageId } });
  if (!image) throw new AppError(404, "Image not found.");
  await prisma.$transaction(async (tx) => {
    await tx.lookImage.delete({ where: { id: imageId } });
    if (image.isCoverImage) {
      const next = await tx.lookImage.findFirst({ where: { lookId: image.lookId }, orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] });
      if (next) await tx.lookImage.update({ where: { id: next.id }, data: { isCoverImage: true } });
    }
    const remaining = await tx.lookImage.count({ where: { lookId: image.lookId } });
    if (remaining === 0) await tx.look.update({ where: { id: image.lookId }, data: { isPublished: false } });
  });
  await logActivity({ adminId: admin.id, action: "look.image_deleted", module: "looks", recordId: image.lookId, ipAddress });
}
