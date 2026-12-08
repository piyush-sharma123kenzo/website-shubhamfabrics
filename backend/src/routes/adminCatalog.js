import { Router } from "express";
import multer from "multer";
import { AppError } from "../lib/errors.js";
import { ROLES } from "../lib/roles.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import * as catalog from "../services/catalog.js";
import * as looks from "../services/looks.js";

const router = Router();
const allowed = requireRole(ROLES.OWNER, ROLES.PRODUCT);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: looks.MAX_UPLOAD_BYTES, files: looks.MAX_FILES_PER_UPLOAD },
});

function uploadImages(field) {
  const handler = upload.array(field, looks.MAX_FILES_PER_UPLOAD);
  return (req, res, next) =>
    handler(req, res, (error) => {
      if (!error) return next();
      if (error.code === "LIMIT_FILE_SIZE") return next(new AppError(400, `Image size must not exceed ${looks.MAX_UPLOAD_LABEL}.`));
      if (error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE") {
        return next(new AppError(400, `Upload at most ${looks.MAX_FILES_PER_UPLOAD} images at a time.`));
      }
      return next(new AppError(400, "The upload could not be read. Please try again."));
    });
}

const ip = (req) => req.ip || null;

function handle(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

router.use(requireAuth, allowed);

router.get("/summary", handle(async (_req, res) => {
  res.json({ success: true, summary: await catalog.catalogSummary() });
}));

// Categories, collections and fabrics share one set of routes: /:kind where kind is category, collection or fabric.
const KINDS = { categories: "category", collections: "collection", fabrics: "fabric" };
for (const [plural, kind] of Object.entries(KINDS)) {
  router.get(`/${plural}`, handle(async (_req, res) => {
    res.json({ success: true, [plural]: await catalog.listTaxonomy(kind) });
  }));
  router.post(`/${plural}`, handle(async (req, res) => {
    const item = await catalog.createTaxonomy(kind, req.body || {}, req.admin, ip(req));
    res.status(201).json({ success: true, [kind]: item });
  }));
  router.get(`/${plural}/:id`, handle(async (req, res) => {
    res.json({ success: true, [kind]: await catalog.getTaxonomy(kind, req.params.id) });
  }));
  router.patch(`/${plural}/:id`, handle(async (req, res) => {
    const item = await catalog.updateTaxonomy(kind, req.params.id, req.body || {}, req.admin, ip(req));
    res.json({ success: true, [kind]: item });
  }));
  router.delete(`/${plural}/:id`, handle(async (req, res) => {
    await catalog.deleteTaxonomy(kind, req.params.id, req.admin, ip(req));
    res.json({ success: true, message: `${kind[0].toUpperCase()}${kind.slice(1)} deleted.` });
  }));
}

router.get("/products", handle(async (_req, res) => {
  res.json({ success: true, products: await catalog.listAdminProducts() });
}));

router.post("/products", handle(async (req, res) => {
  const product = await catalog.createProduct(req.body || {}, req.admin, ip(req));
  res.status(201).json({ success: true, product });
}));

// Image routes are registered before "/products/:id" so they are not mistaken for product IDs.
router.get("/images/:imageId/:variant", handle(async (req, res) => {
  const { data, mimeType } = await catalog.getProductImageBytes(req.params.imageId, req.params.variant, { publishedOnly: false });
  res.set("Content-Type", mimeType);
  res.set("Cache-Control", "private, max-age=3600");
  res.end(data);
}));

router.post("/images/:imageId/cover", handle(async (req, res) => {
  await catalog.setProductCover(req.params.imageId, req.admin, ip(req));
  res.json({ success: true, message: "Cover image set." });
}));

router.delete("/images/:imageId", handle(async (req, res) => {
  await catalog.deleteProductImage(req.params.imageId, req.admin, ip(req));
  res.json({ success: true, message: "Image deleted." });
}));

router.get("/products/:id", handle(async (req, res) => {
  res.json({ success: true, product: await catalog.getAdminProduct(req.params.id) });
}));

router.patch("/products/:id", handle(async (req, res) => {
  const product = await catalog.updateProduct(req.params.id, req.body || {}, req.admin, ip(req));
  res.json({ success: true, product });
}));

router.delete("/products/:id", handle(async (req, res) => {
  await catalog.deleteProduct(req.params.id, req.admin, ip(req));
  res.json({ success: true, message: "Product deleted." });
}));

router.put("/products/:id/images/order", handle(async (req, res) => {
  await catalog.reorderProductImages(req.params.id, req.body?.imageIds, req.admin, ip(req));
  res.json({ success: true, message: "Image order saved." });
}));

router.post("/products/:id/images", uploadImages("images"), handle(async (req, res) => {
  const images = await catalog.addProductImages(req.params.id, req.files || [], req.admin, ip(req));
  res.status(201).json({ success: true, images });
}));

export default router;
