import { Router } from "express";
import { ROLES } from "../lib/roles.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import * as cms from "../services/cms.js";

const router = Router();
// Website content is managed by the Owner and Content Manager.
const allowed = requireRole(ROLES.OWNER, ROLES.CONTENT);

const ip = (req) => req.ip || null;

function handle(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// Only the /cms paths; other admin modules are mounted on the same prefix.
router.use("/cms", requireAuth, allowed);

router.get("/cms/summary", handle(async (_req, res) => {
  res.json({ success: true, summary: await cms.cmsSummary() });
}));

// Homepage sections
router.get("/cms/homepage", handle(async (_req, res) => {
  res.json({ success: true, sections: await cms.listHomepageSections() });
}));

router.put("/cms/homepage/order", handle(async (req, res) => {
  res.json({ success: true, sections: await cms.reorderHomepageSections(req.body?.keys, req.admin, ip(req)) });
}));

router.patch("/cms/homepage/:key", handle(async (req, res) => {
  res.json({ success: true, section: await cms.updateHomepageSection(req.params.key, req.body || {}, req.admin, ip(req)) });
}));

router.post("/cms/homepage/:key/items", handle(async (req, res) => {
  res.status(201).json({ success: true, item: await cms.addHomepageItem(req.params.key, req.body || {}, req.admin, ip(req)) });
}));

router.patch("/cms/homepage-items/:id", handle(async (req, res) => {
  res.json({ success: true, item: await cms.updateHomepageItem(req.params.id, req.body || {}, req.admin, ip(req)) });
}));

router.delete("/cms/homepage-items/:id", handle(async (req, res) => {
  await cms.deleteHomepageItem(req.params.id, req.admin, ip(req));
  res.json({ success: true, message: "Item removed." });
}));

// Banners
router.get("/cms/banners", handle(async (req, res) => {
  res.json({ success: true, banners: await cms.listBanners({ category: req.query.category, status: req.query.status }) });
}));

router.post("/cms/banners", handle(async (req, res) => {
  res.status(201).json({ success: true, banner: await cms.createBanner(req.body || {}, req.admin, ip(req)) });
}));

router.get("/cms/banners/:id", handle(async (req, res) => {
  res.json({ success: true, banner: await cms.getBanner(req.params.id) });
}));

router.patch("/cms/banners/:id", handle(async (req, res) => {
  res.json({ success: true, banner: await cms.updateBanner(req.params.id, req.body || {}, req.admin, ip(req)) });
}));

router.put("/cms/banners/:id/status", handle(async (req, res) => {
  res.json({ success: true, banner: await cms.setBannerStatus(req.params.id, req.body?.status, req.admin, ip(req)) });
}));

router.post("/cms/banners/:id/duplicate", handle(async (req, res) => {
  res.status(201).json({ success: true, banner: await cms.duplicateBanner(req.params.id, req.admin, ip(req)) });
}));

router.delete("/cms/banners/:id", handle(async (req, res) => {
  await cms.deleteBanner(req.params.id, req.admin, ip(req));
  res.json({ success: true, message: "Banner deleted." });
}));

// Festival greetings
router.get("/cms/festivals", handle(async (_req, res) => {
  res.json({ success: true, festivals: await cms.listFestivals() });
}));

router.post("/cms/festivals", handle(async (req, res) => {
  res.status(201).json({ success: true, festival: await cms.createFestival(req.body || {}, req.admin, ip(req)) });
}));

router.get("/cms/festivals/:id", handle(async (req, res) => {
  res.json({ success: true, festival: await cms.getFestival(req.params.id) });
}));

router.patch("/cms/festivals/:id", handle(async (req, res) => {
  res.json({ success: true, festival: await cms.updateFestival(req.params.id, req.body || {}, req.admin, ip(req)) });
}));

router.put("/cms/festivals/:id/status", handle(async (req, res) => {
  res.json({ success: true, festival: await cms.setFestivalStatus(req.params.id, req.body?.status, req.admin, ip(req)) });
}));

router.delete("/cms/festivals/:id", handle(async (req, res) => {
  await cms.deleteFestival(req.params.id, req.admin, ip(req));
  res.json({ success: true, message: "Festival greeting deleted." });
}));

export default router;
