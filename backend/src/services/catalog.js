import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { logActivity } from "../lib/activity.js";
import { processUpload } from "./looks.js";

// Catalogue: categories, collections, fabrics and products. Everything the public website shows
// comes from these tables. Product images are stored in PostgreSQL, like Look images.

export const CONTENT_STATUSES = ["DRAFT", "ACTIVE"];
const MAX_NAME = 150;
const MAX_DETAILS = 20;
const MAX_DETAIL_LENGTH = 300;

// Each taxonomy entity shares the same shape and rules.
const TAXONOMY = {
  category: { model: "category", label: "Category", action: "category" },
  collection: { model: "collection", label: "Collection", action: "collection" },
  fabric: { model: "fabric", label: "Fabric", action: "fabric" },
};

export function slugify(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function cleanText(value, max) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim().slice(0, max);
  return text || null;
}

function cleanName(value) {
  const name = String(value || "").trim().slice(0, MAX_NAME);
  if (!name) throw new AppError(400, "Please enter a name.");
  return name;
}

function cleanStatus(value, fallback = "DRAFT") {
  if (value === undefined) return fallback;
  const status = String(value).toUpperCase();
  if (!CONTENT_STATUSES.includes(status)) throw new AppError(400, "Status must be Draft or Active.");
  return status;
}

function cleanOrder(value, fallback = 0) {
  if (value === undefined) return fallback;
  const order = Number(value);
  if (!Number.isInteger(order) || order < 0 || order > 9999) throw new AppError(400, "Display order must be a whole number.");
  return order;
}

function cleanDetails(value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new AppError(400, "Details must be a list.");
  const items = value.map((item) => String(item).trim().slice(0, MAX_DETAIL_LENGTH)).filter(Boolean);
  if (items.length > MAX_DETAILS) throw new AppError(400, `Add at most ${MAX_DETAILS} details.`);
  return items;
}

async function uniqueSlug(model, base, excludeId) {
  const root = slugify(base);
  if (!root) throw new AppError(400, "The slug must contain letters or numbers.");
  let candidate = root;
  for (let attempt = 2; ; attempt++) {
    const found = await model.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!found || found.id === excludeId) return candidate;
    candidate = `${root}-${attempt}`;
  }
}

// ---------- Categories, collections and fabrics ----------

const TAXONOMY_SELECT = { id: true, name: true, slug: true, description: true, displayOrder: true, status: true, updatedAt: true };
// Categories also carry a subtitle and the subcategory names shown on the website.
const CATEGORY_SELECT = { ...TAXONOMY_SELECT, subtitle: true, subcategories: true };

function taxonomyModel(kind) {
  return prisma[TAXONOMY[kind].model];
}

function selectFor(kind) {
  return kind === "category" ? CATEGORY_SELECT : TAXONOMY_SELECT;
}

// Extra fields that only categories have.
function categoryFields(kind, body) {
  if (kind !== "category") return {};
  const fields = {};
  if (body.subtitle !== undefined) fields.subtitle = cleanText(body.subtitle, 160);
  if (body.subcategories !== undefined) {
    if (!Array.isArray(body.subcategories)) throw new AppError(400, "Subcategories must be a list.");
    fields.subcategories = body.subcategories.map((item) => String(item).trim().slice(0, 120)).filter(Boolean).slice(0, 50);
  }
  return fields;
}

export async function listTaxonomy(kind, { publishedOnly = false } = {}) {
  const items = await taxonomyModel(kind).findMany({
    where: publishedOnly ? { status: "ACTIVE" } : {},
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    select: { ...selectFor(kind), _count: { select: { products: true } } },
  });
  return items.map(({ _count, ...item }) => ({ ...item, productCount: _count.products }));
}

export async function getTaxonomy(kind, id) {
  const item = await taxonomyModel(kind).findUnique({ where: { id }, select: selectFor(kind) });
  if (!item) throw new AppError(404, `${TAXONOMY[kind].label} not found.`);
  return item;
}

export async function createTaxonomy(kind, body, admin, ipAddress) {
  const name = cleanName(body.name);
  const slug = await uniqueSlug(taxonomyModel(kind), body.slug || name);
  const item = await taxonomyModel(kind).create({
    data: {
      name,
      slug,
      description: cleanText(body.description, 1000),
      displayOrder: cleanOrder(body.displayOrder),
      status: cleanStatus(body.status),
      ...categoryFields(kind, body),
    },
    select: selectFor(kind),
  });
  await logActivity({ adminId: admin.id, action: `${TAXONOMY[kind].action}.created`, module: "catalog", recordId: item.id, summary: item.name, ipAddress });
  return item;
}

export async function updateTaxonomy(kind, id, body, admin, ipAddress) {
  await getTaxonomy(kind, id);
  const data = {};
  if (body.name !== undefined) data.name = cleanName(body.name);
  // A slug changes only when someone types a new one, so renaming never breaks existing links.
  if (body.slug) data.slug = await uniqueSlug(taxonomyModel(kind), body.slug, id);
  if (body.description !== undefined) data.description = cleanText(body.description, 1000);
  if (body.displayOrder !== undefined) data.displayOrder = cleanOrder(body.displayOrder);
  if (body.status !== undefined) data.status = cleanStatus(body.status);
  Object.assign(data, categoryFields(kind, body));
  const item = await taxonomyModel(kind).update({ where: { id }, data, select: selectFor(kind) });
  await logActivity({ adminId: admin.id, action: `${TAXONOMY[kind].action}.updated`, module: "catalog", recordId: id, summary: Object.keys(data).join(", "), ipAddress });
  return item;
}

export async function deleteTaxonomy(kind, id, admin, ipAddress) {
  const item = await taxonomyModel(kind).findUnique({ where: { id }, select: { ...selectFor(kind), _count: { select: { products: true } } } });
  if (!item) throw new AppError(404, `${TAXONOMY[kind].label} not found.`);
  if (item._count.products > 0) {
    throw new AppError(409, `${item.name} is used by ${item._count.products} product(s). Move or remove those products first, or set it to Draft.`);
  }
  await taxonomyModel(kind).delete({ where: { id } });
  await logActivity({ adminId: admin.id, action: `${TAXONOMY[kind].action}.deleted`, module: "catalog", recordId: id, summary: item.name, ipAddress });
}

// ---------- Products ----------

// Product fields exactly as the public website reads them.
function productCardShape(product) {
  const cover = product.images.find((image) => image.isCoverImage) || product.images[0] || null;
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    category: product.category?.slug || null,
    categoryName: product.category?.name || null,
    subcategory: product.subcategory,
    collection: product.collection?.name || null,
    fabric: product.fabric?.name || null,
    fabricSlug: product.fabric?.slug || null,
    fabricDescription: product.fabricDescription,
    description: product.description,
    story: product.story,
    details: product.details,
    careInstructions: product.careInstructions,
    lookSlug: product.look?.slug || null,
    status: product.status === "ACTIVE" ? "active" : "draft",
    featured: product.isFeatured,
    newArrival: product.isNewArrival,
    bestSeller: product.isBestSeller,
    fallInLove: product.isFallInLove,
    displayOrder: product.displayOrder,
    images: product.images.map(publicImage),
    coverImage: cover ? publicImage(cover) : null,
  };
}

function publicImage(image) {
  return {
    id: image.id,
    altText: image.altText,
    width: image.width,
    height: image.height,
    isCoverImage: image.isCoverImage,
    thumb: `/api/catalog/images/${image.id}/thumb`,
    full: `/api/catalog/images/${image.id}/full`,
  };
}

const PRODUCT_INCLUDE = {
  category: { select: { name: true, slug: true } },
  collection: { select: { name: true, slug: true } },
  fabric: { select: { name: true, slug: true } },
  look: { select: { slug: true } },
  images: { select: { id: true, altText: true, width: true, height: true, isCoverImage: true, displayOrder: true }, orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] },
};

const ADMIN_PRODUCT_INCLUDE = {
  ...PRODUCT_INCLUDE,
  images: { select: { id: true, imageName: true, fileSize: true, altText: true, width: true, height: true, isCoverImage: true, displayOrder: true }, orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] },
};

// Public list: active products only, with optional filters.
export async function listPublicProducts(filters = {}) {
  const where = { status: "ACTIVE" };
  if (filters.category) where.category = { slug: String(filters.category) };
  if (filters.collection) where.collection = { slug: String(filters.collection) };
  if (filters.fabric) where.fabric = { slug: String(filters.fabric) };
  for (const flag of ["featured", "newArrival", "bestSeller", "fallInLove"]) {
    if (filters[flag]) where[{ featured: "isFeatured", newArrival: "isNewArrival", bestSeller: "isBestSeller", fallInLove: "isFallInLove" }[flag]] = true;
  }
  const products = await prisma.product.findMany({
    where,
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    include: PRODUCT_INCLUDE,
  });
  return products.map(productCardShape);
}

export async function getPublicProductBySlug(slug) {
  const product = await prisma.product.findFirst({ where: { slug, status: "ACTIVE" }, include: PRODUCT_INCLUDE });
  if (!product) throw new AppError(404, "That product could not be found.");
  return productCardShape(product);
}

export async function listAdminProducts() {
  const products = await prisma.product.findMany({
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    include: ADMIN_PRODUCT_INCLUDE,
  });
  return products.map((product) => ({ ...productCardShape(product), dbStatus: product.status }));
}

export async function getAdminProduct(id) {
  const product = await prisma.product.findUnique({ where: { id }, include: ADMIN_PRODUCT_INCLUDE });
  if (!product) throw new AppError(404, "Product not found.");
  return { ...productCardShape(product), dbStatus: product.status, categoryId: product.categoryId, collectionId: product.collectionId, fabricId: product.fabricId, lookId: product.lookId, images: product.images.map((image) => ({ ...publicImage(image), imageName: image.imageName, fileSize: image.fileSize })) };
}

async function assertOptionalRelation(model, id, label) {
  if (id === undefined) return undefined;
  if (id === null || id === "") return null;
  const found = await model.findUnique({ where: { id: String(id) }, select: { id: true } });
  if (!found) throw new AppError(400, `The selected ${label} could not be found.`);
  return String(id);
}

async function productRelations(body) {
  const data = {};
  data.categoryId = await assertOptionalRelation(prisma.category, body.categoryId, "category");
  data.collectionId = await assertOptionalRelation(prisma.collection, body.collectionId, "collection");
  data.fabricId = await assertOptionalRelation(prisma.fabric, body.fabricId, "fabric");
  data.lookId = await assertOptionalRelation(prisma.look, body.lookId, "Look");
  return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
}

function productFlags(body) {
  const flags = {};
  if (body.isFeatured !== undefined) flags.isFeatured = Boolean(body.isFeatured);
  if (body.isNewArrival !== undefined) flags.isNewArrival = Boolean(body.isNewArrival);
  if (body.isBestSeller !== undefined) flags.isBestSeller = Boolean(body.isBestSeller);
  if (body.isFallInLove !== undefined) flags.isFallInLove = Boolean(body.isFallInLove);
  return flags;
}

export async function createProduct(body, admin, ipAddress) {
  const name = cleanName(body.name);
  const slug = await uniqueSlug(prisma.product, body.slug || name);
  const relations = await productRelations(body);
  const product = await prisma.product.create({
    data: {
      name,
      slug,
      subcategory: cleanText(body.subcategory, 120),
      description: cleanText(body.description, 3000),
      story: cleanText(body.story, 3000),
      fabricDescription: cleanText(body.fabricDescription, 1000),
      careInstructions: cleanText(body.careInstructions, 1000),
      details: cleanDetails(body.details) ?? [],
      status: cleanStatus(body.status),
      displayOrder: cleanOrder(body.displayOrder),
      ...productFlags(body),
      ...relations,
    },
  });
  await logActivity({ adminId: admin.id, action: "product.created", module: "catalog", recordId: product.id, summary: product.name, ipAddress });
  return getAdminProduct(product.id);
}

export async function updateProduct(id, body, admin, ipAddress) {
  const existing = await prisma.product.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!existing) throw new AppError(404, "Product not found.");
  const data = {};
  if (body.name !== undefined) data.name = cleanName(body.name);
  // A slug changes only when someone types a new one, so renaming never breaks existing links.
  if (body.slug) data.slug = await uniqueSlug(prisma.product, body.slug, id);
  if (body.subcategory !== undefined) data.subcategory = cleanText(body.subcategory, 120);
  if (body.description !== undefined) data.description = cleanText(body.description, 3000);
  if (body.story !== undefined) data.story = cleanText(body.story, 3000);
  if (body.fabricDescription !== undefined) data.fabricDescription = cleanText(body.fabricDescription, 1000);
  if (body.careInstructions !== undefined) data.careInstructions = cleanText(body.careInstructions, 1000);
  if (body.details !== undefined) data.details = cleanDetails(body.details);
  if (body.status !== undefined) data.status = cleanStatus(body.status);
  if (body.displayOrder !== undefined) data.displayOrder = cleanOrder(body.displayOrder);
  Object.assign(data, productFlags(body), await productRelations(body));
  await prisma.product.update({ where: { id }, data });
  await logActivity({ adminId: admin.id, action: "product.updated", module: "catalog", recordId: id, summary: Object.keys(data).join(", "), ipAddress });
  return getAdminProduct(id);
}

export async function deleteProduct(id, admin, ipAddress) {
  const product = await prisma.product.findUnique({ where: { id }, select: { name: true } });
  if (!product) throw new AppError(404, "Product not found.");
  // ProductImage rows are removed by the database cascade in the same statement.
  await prisma.product.delete({ where: { id } });
  await logActivity({ adminId: admin.id, action: "product.deleted", module: "catalog", recordId: id, summary: product.name, ipAddress });
}

// ---------- Product images ----------

export async function addProductImages(productId, files, admin, ipAddress) {
  if (!Array.isArray(files) || files.length === 0) throw new AppError(400, "Please choose at least one image.");
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true, name: true } });
  if (!product) throw new AppError(404, "Product not found.");

  const processed = [];
  for (const file of files) processed.push(await processUpload(file));

  const created = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ${productId} FOR UPDATE`;
    const last = await tx.productImage.aggregate({ where: { productId }, _max: { displayOrder: true } });
    const hasCover = (await tx.productImage.count({ where: { productId, isCoverImage: true } })) > 0;
    const rows = [];
    for (let index = 0; index < processed.length; index++) {
      rows.push(
        await tx.productImage.create({
          data: {
            ...processed[index],
            productId,
            displayOrder: (last._max.displayOrder ?? 0) + index + 1,
            isCoverImage: !hasCover && index === 0,
          },
          select: { id: true, imageName: true, fileSize: true, altText: true, width: true, height: true, isCoverImage: true, displayOrder: true },
        }),
      );
    }
    return rows;
  }, { timeout: 60000 });

  await logActivity({ adminId: admin.id, action: "product.images_added", module: "catalog", recordId: productId, summary: `${created.length} image(s) for ${product.name}`, ipAddress });
  return created.map(publicImage);
}

export async function setProductCover(imageId, admin, ipAddress) {
  const image = await prisma.productImage.findUnique({ where: { id: imageId }, select: { id: true, productId: true } });
  if (!image) throw new AppError(404, "Image not found.");
  await prisma.$transaction([
    prisma.productImage.updateMany({ where: { productId: image.productId, isCoverImage: true }, data: { isCoverImage: false } }),
    prisma.productImage.update({ where: { id: imageId }, data: { isCoverImage: true } }),
  ]);
  await logActivity({ adminId: admin.id, action: "product.cover_changed", module: "catalog", recordId: image.productId, ipAddress });
}

export async function deleteProductImage(imageId, admin, ipAddress) {
  const image = await prisma.productImage.findUnique({ where: { id: imageId } });
  if (!image) throw new AppError(404, "Image not found.");
  await prisma.$transaction(async (tx) => {
    await tx.productImage.delete({ where: { id: imageId } });
    if (image.isCoverImage) {
      const next = await tx.productImage.findFirst({ where: { productId: image.productId }, orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] });
      if (next) await tx.productImage.update({ where: { id: next.id }, data: { isCoverImage: true } });
    }
  });
  await logActivity({ adminId: admin.id, action: "product.image_deleted", module: "catalog", recordId: image.productId, ipAddress });
}

export async function reorderProductImages(productId, imageIds, admin, ipAddress) {
  if (!Array.isArray(imageIds) || imageIds.length === 0) throw new AppError(400, "Please provide a valid list of images.");
  const ids = imageIds.map((item) => String(item));
  if (new Set(ids).size !== ids.length) throw new AppError(400, "The list contains duplicate images.");
  const images = await prisma.productImage.findMany({ where: { productId, id: { in: ids } }, select: { id: true } });
  if (images.length !== ids.length) throw new AppError(400, "Some images do not belong to this product.");
  await prisma.$transaction(ids.map((id, index) => prisma.productImage.update({ where: { id }, data: { displayOrder: index + 1 } })));
  await logActivity({ adminId: admin.id, action: "product.images_reordered", module: "catalog", recordId: productId, ipAddress });
}

// Serves product image bytes. Public callers only get images of active products.
export async function getProductImageBytes(imageId, variant, { publishedOnly }) {
  if (!["full", "thumb"].includes(variant)) throw new AppError(404, "Image not found.");
  const image = await prisma.productImage.findUnique({
    where: { id: imageId },
    select: { mimeType: true, imageData: variant === "full", thumbData: variant === "thumb", product: { select: { status: true } } },
  });
  if (!image || (publishedOnly && image.product.status !== "ACTIVE")) throw new AppError(404, "Image not found.");
  return { data: variant === "full" ? image.imageData : image.thumbData, mimeType: "image/webp" };
}

export async function catalogSummary() {
  const [products, active, categories, collections, fabrics] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.category.count(),
    prisma.collection.count(),
    prisma.fabric.count(),
  ]);
  return { products, activeProducts: active, draftProducts: products - active, categories, collections, fabrics };
}
