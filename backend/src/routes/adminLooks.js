import { Router } from "express";
import multer from "multer";
import { AppError } from "../lib/errors.js";
import { ROLES } from "../lib/roles.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import * as looks from "../services/looks.js";

const router = Router();
const allowed = requireRole(ROLES.OWNER, ROLES.CONTENT);

// Files are held in memory only long enough to be processed and written to PostgreSQL.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: looks.MAX_UPLOAD_BYTES, files: looks.MAX_FILES_PER_UPLOAD },
});

// Turns multer's errors into the same clear messages the rest of the API uses.
function uploadFields(field, maxCount) {
  const handler = maxCount === 1 ? upload.single(field) : upload.array(field, maxCount);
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
  res.json({ success: true, summary: await looks.looksSummary() });
}));

router.get("/", handle(async (_req, res) => {
  res.json({ success: true, looks: await looks.listAllLooks() });
}));

router.post("/", handle(async (req, res) => {
  const look = await looks.createLook(req.body || {}, req.admin, ip(req));
  res.status(201).json({ success: true, look });
}));

router.put("/order", handle(async (req, res) => {
  await looks.reorderLooks(req.body?.lookIds, req.admin, ip(req));
  res.json({ success: true, message: "Look order saved." });
}));

// Image routes are registered before "/:id" so they are not mistaken for Look IDs.
router.get("/images/:imageId/:variant", handle(async (req, res) => {
  const { data, mimeType } = await looks.getImageBytes(req.params.imageId, req.params.variant, { publishedOnly: false });
  res.set("Content-Type", mimeType);
  res.set("Cache-Control", "private, max-age=3600");
  res.end(data);
}));

router.patch("/images/:imageId", handle(async (req, res) => {
  await looks.updateImageAlt(req.params.imageId, req.body?.altText, req.admin, ip(req));
  res.json({ success: true, message: "Image details saved." });
}));

router.post("/images/:imageId/cover", handle(async (req, res) => {
  await looks.setCoverImage(req.params.imageId, req.admin, ip(req));
  res.json({ success: true, message: "Cover image set." });
}));

router.put("/images/:imageId/replace", uploadFields("image", 1), handle(async (req, res) => {
  const image = await looks.replaceImage(req.params.imageId, req.file, req.admin, ip(req));
  res.json({ success: true, image });
}));

router.delete("/images/:imageId", handle(async (req, res) => {
  await looks.deleteImage(req.params.imageId, req.admin, ip(req));
  res.json({ success: true, message: "Image deleted." });
}));

router.get("/:id", handle(async (req, res) => {
  res.json({ success: true, look: await looks.getLookForAdmin(req.params.id) });
}));

router.patch("/:id", handle(async (req, res) => {
  const look = await looks.updateLook(req.params.id, req.body || {}, req.admin, ip(req));
  res.json({ success: true, look });
}));

router.delete("/:id", handle(async (req, res) => {
  await looks.deleteLook(req.params.id, req.admin, ip(req));
  res.json({ success: true, message: "Look deleted." });
}));

router.put("/:id/images/order", handle(async (req, res) => {
  await looks.reorderImages(req.params.id, req.body?.imageIds, req.admin, ip(req));
  res.json({ success: true, message: "Image order saved." });
}));

router.post("/:id/images", uploadFields("images", looks.MAX_FILES_PER_UPLOAD), handle(async (req, res) => {
  const created = await looks.addImages(req.params.id, req.files || [], req.admin, ip(req));
  res.status(201).json({ success: true, images: created });
}));

export default router;
