import sharp from "sharp";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { logActivity } from "../lib/activity.js";
import { decodeBmp, isBmp } from "../lib/bmp.js";

// Looks are curated photo collections. Image bytes live in PostgreSQL. Every image row belongs to one Look.

export const LOOK_COUNT = 21; // number of Look slots created by the seed script
const MAX_LOOK_NUMBER = 9999; // admins can add Looks beyond the seeded slots
export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024; // per image; the only size limit for Look and product images
export const MAX_UPLOAD_LABEL = "30 MB";
export const MAX_FILES_PER_UPLOAD = 30;
// Safety ceiling against decompression bombs only. It is not a minimum or a maximum size for the picture.
const MAX_INPUT_PIXELS = 268_402_689;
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

const FILE_ERRORS = {
  tooLarge: `Image size must not exceed ${MAX_UPLOAD_LABEL}.`,
  unsupported: "This image format is not supported.",
  corrupt: "Unable to process this image. Please upload a valid image.",
};

// Signature check on the first bytes. The filename and the browser's Content-Type are never trusted on their own.
function sniffFormat(buffer) {
  const ascii = (start, end) => buffer.subarray(start, end).toString("latin1");
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpeg";
  if (buffer.length >= 8 && buffer[0] === 0x89 && ascii(1, 4) === "PNG") return "png";
  if (buffer.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "gif";
  if (buffer.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (buffer.length >= 12 && ascii(4, 8) === "ftyp" && /^(avif|avis)$/.test(ascii(8, 12))) return "avif";
  if (isBmp(buffer)) return "bmp";
  return null;
}

// Decodes the file far enough to know its size and pixels. Returns { format, meta } or { error }.
async function readImage(buffer) {
  const format = sniffFormat(buffer);
  if (!format) return { error: FILE_ERRORS.unsupported };

  if (format === "bmp") {
    let bmp;
    try {
      bmp = decodeBmp(buffer);
    } catch {
      return { error: FILE_ERRORS.corrupt };
    }
    if (!bmp) return { error: FILE_ERRORS.unsupported };
    return { format, raw: bmp, meta: { width: bmp.width, height: bmp.height } };
  }

  let meta;
  try {
    meta = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    return { error: FILE_ERRORS.corrupt };
  }
  // Pixel data is checked with the real format, so a file that claims one type but holds another is rejected.
  const realFormat = meta.format === "heif" && meta.compression === "av1" ? "avif" : meta.format;
  if (realFormat !== format || !meta.width || !meta.height) return { error: FILE_ERRORS.corrupt };
  return { format, meta };
}

// Validates and converts several files. Every file is checked; if any fail, nothing is written and
// the error names each failing file. Dimensions are never checked: any size is accepted, and small
// images are never enlarged.
export async function processUploads(files) {
  const processed = [];
  const failures = [];
  for (const file of files) {
    const name = String(file?.originalname || "image").slice(0, 200);
    try {
      processed.push(await processOne(file));
    } catch (error) {
      if (!(error instanceof FileRejected)) throw error;
      failures.push(`${name}: ${error.message}`);
    }
  }
  if (failures.length > 0) throw new AppError(400, failures.join(" "));
  return processed;
}

export async function processUpload(file) {
  const [processed] = await processUploads([file]);
  return processed;
}

class FileRejected extends Error {}

async function processOne(file) {
  if (!file || !file.buffer) throw new FileRejected("The file could not be read. Please try again.");
  if (file.size > MAX_UPLOAD_BYTES || file.buffer.length > MAX_UPLOAD_BYTES) throw new FileRejected(FILE_ERRORS.tooLarge);
  // A declared type that is clearly not an image is rejected up front. Empty or application/octet-stream is allowed,
  // because some systems send those for AVIF or BMP; the bytes decide in that case.
  if (file.mimetype && !file.mimetype.startsWith("image/") && file.mimetype !== "application/octet-stream") {
    throw new FileRejected(FILE_ERRORS.unsupported);
  }

  const image = await readImage(file.buffer);
  if (image.error) throw new FileRejected(image.error);

  try {
    // Decoding runs again on the real pixels, so a truncated file fails here and is reported as corrupt.
    const source = () => (image.raw
      ? sharp(image.raw.data, { raw: { width: image.raw.width, height: image.raw.height, channels: image.raw.channels } })
      : sharp(file.buffer, { limitInputPixels: MAX_INPUT_PIXELS })).rotate();
    const full = await source().resize({ width: FULL_MAX_EDGE, height: FULL_MAX_EDGE, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
    const thumb = await source().resize({ width: THUMB_MAX_EDGE, height: THUMB_MAX_EDGE, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();

    return {
      imageName: String(file.originalname || "image").slice(0, 200),
      mimeType: "image/webp",
      fileSize: full.data.length,
      width: full.info.width,
      height: full.info.height,
      imageData: full.data,
      thumbData: thumb,
    };
  } catch {
    throw new FileRejected(FILE_ERRORS.corrupt);
  }
}

// Adds images to a Look in one transaction. Either every file is saved or none is.
export async function addImages(lookId, files, admin, ipAddress) {
  if (!Array.isArray(files) || files.length === 0) throw new AppError(400, "Please choose at least one image.");
  if (files.length > MAX_FILES_PER_UPLOAD) throw new AppError(400, `Upload at most ${MAX_FILES_PER_UPLOAD} images at a time.`);
  const look = await prisma.look.findUnique({ where: { id: lookId }, select: { id: true, title: true } });
  if (!look) throw new AppError(404, "Look not found.");

  const processed = await processUploads(files);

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
