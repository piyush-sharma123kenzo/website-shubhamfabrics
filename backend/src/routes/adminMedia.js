import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { logActivity } from "../lib/activity.js";
import { ROLES } from "../lib/roles.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import * as media from "../services/media.js";

const router = Router();
const allowed = requireRole(ROLES.OWNER, ROLES.CONTENT, ROLES.PRODUCT);

router.post("/media/signature", requireAuth, allowed, (req, res, next) => {
  try {
    res.json({ success: true, upload: media.createUploadSignature(req.body?.folder) });
  } catch (error) {
    next(error);
  }
});

router.post("/media/assets", requireAuth, allowed, async (req, res, next) => {
  try {
    const publicId = String(req.body?.publicId || "");
    const folderKey = String(req.body?.folder || "");
    const altText = String(req.body?.altText || "").trim().slice(0, 300);
    if (!publicId) throw new AppError(400, "publicId is required.");

    const resource = await media.fetchResource(publicId);
    media.validateResource(resource, folderKey);

    const asset = await prisma.mediaAsset.create({
      data: {
        publicId: resource.public_id,
        secureUrl: resource.secure_url,
        folder: folderKey,
        format: String(resource.format).toLowerCase(),
        bytes: resource.bytes,
        width: resource.width ?? null,
        height: resource.height ?? null,
        altText: altText || null,
        uploadedById: req.admin.id,
      },
    });
    await logActivity({ adminId: req.admin.id, action: "media.uploaded", module: "media", recordId: asset.id, ipAddress: req.ip || null });
    res.status(201).json({ success: true, asset });
  } catch (error) {
    next(error);
  }
});

router.get("/media/assets", requireAuth, allowed, async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 40));
    const where = { deletedAt: null };
    if (req.query.folder && media.MEDIA_FOLDERS[req.query.folder]) where.folder = req.query.folder;
    const [total, items] = await Promise.all([
      prisma.mediaAsset.count({ where }),
      prisma.mediaAsset.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { createdAt: "desc" } }),
    ]);
    res.json({ success: true, page, pageSize, total, items });
  } catch (error) {
    next(error);
  }
});

router.patch("/media/assets/:id", requireAuth, allowed, async (req, res, next) => {
  try {
    const altText = String(req.body?.altText || "").trim().slice(0, 300);
    const asset = await prisma.mediaAsset.update({ where: { id: req.params.id }, data: { altText: altText || null } });
    res.json({ success: true, asset });
  } catch (error) {
    next(error);
  }
});

router.delete("/media/assets/:id", requireAuth, allowed, async (req, res, next) => {
  try {
    const asset = await prisma.mediaAsset.findUnique({ where: { id: req.params.id } });
    if (!asset || asset.deletedAt) throw new AppError(404, "Image not found.");
    // Reference checks against published content are added with the content modules in later stages.
    await media.destroyResource(asset.publicId);
    await prisma.mediaAsset.update({ where: { id: asset.id }, data: { deletedAt: new Date() } });
    await logActivity({ adminId: req.admin.id, action: "media.deleted", module: "media", recordId: asset.id, ipAddress: req.ip || null });
    res.json({ success: true, message: "Image deleted." });
  } catch (error) {
    next(error);
  }
});

export default router;
