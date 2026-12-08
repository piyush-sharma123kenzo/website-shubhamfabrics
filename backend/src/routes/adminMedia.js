import { Router } from "express";
import multer from "multer";
import { AppError } from "../lib/errors.js";
import { ROLES } from "../lib/roles.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import * as media from "../services/media.js";

const router = Router();
// Website content managers and product managers can use the Media Library.
const allowed = requireRole(ROLES.OWNER, ROLES.CONTENT, ROLES.PRODUCT);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: media.MAX_MEDIA_BYTES, files: media.MAX_MEDIA_FILES },
});

// Converts multer errors into the same clear messages used across the API.
function uploadFiles(field, maxCount) {
  const handler = maxCount === 1 ? upload.single(field) : upload.array(field, maxCount);
  return (req, res, next) =>
    handler(req, res, (error) => {
      if (!error) return next();
      if (error.code === "LIMIT_FILE_SIZE") return next(new AppError(400, "Each image must be 25 MB or smaller."));
      if (error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE") {
        return next(new AppError(400, `Upload at most ${media.MAX_MEDIA_FILES} images at a time.`));
      }
      return next(new AppError(400, "The upload could not be read. Please try again."));
    });
}

const ip = (req) => req.ip || null;

function handle(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// Only the /media paths; other admin modules are mounted on the same prefix.
router.use("/media", requireAuth, allowed);

router.get("/media/summary", handle(async (_req, res) => {
  res.json({ success: true, summary: await media.mediaSummary() });
}));

router.get("/media/assets", handle(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 40));
  const result = await media.listMedia({
    page,
    pageSize,
    q: req.query.q,
    category: req.query.category,
    from: req.query.from,
    to: req.query.to,
    includeDeleted: req.query.deleted === "true",
  });
  res.json({ success: true, ...result });
}));

// Several files at once. Title, description, alt text and category apply to every file in the batch.
router.post("/media/assets", uploadFiles("images", media.MAX_MEDIA_FILES), handle(async (req, res) => {
  const result = await media.uploadMedia(req.files || [], req.body || {}, req.admin, ip(req));
  res.status(201).json({ success: true, ...result });
}));

router.get("/media/assets/:id", handle(async (req, res) => {
  res.json({ success: true, asset: await media.getMedia(req.params.id) });
}));

router.patch("/media/assets/:id", handle(async (req, res) => {
  res.json({ success: true, asset: await media.updateMedia(req.params.id, req.body || {}, req.admin, ip(req)) });
}));

router.put("/media/assets/:id/replace", uploadFiles("image", 1), handle(async (req, res) => {
  const file = req.file;
  res.json({ success: true, asset: await media.replaceMedia(req.params.id, file, req.admin, ip(req)) });
}));

router.get("/media/assets/:id/usage", handle(async (req, res) => {
  res.json({ success: true, uses: await media.mediaUsage(req.params.id) });
}));

router.delete("/media/assets/:id", handle(async (req, res) => {
  await media.deleteMedia(req.params.id, req.admin, ip(req));
  res.json({ success: true, message: "Image deleted." });
}));

export default router;
