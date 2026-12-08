import { Router } from "express";
import { AppError } from "../lib/errors.js";
import * as cms from "../services/cms.js";

const router = Router();

function handle(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// Public, read-only. Only published, started and not-yet-expired content is returned.
router.get("/homepage", handle(async (_req, res) => {
  // Short cache so scheduled banners and festivals switch on and off on time.
  res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
  res.json({ success: true, ...(await cms.publicHomepage()) });
}));

export default router;
