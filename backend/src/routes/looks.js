import { Router } from "express";
import * as looks from "../services/looks.js";

// Public, read-only. Unpublished Looks and their images are never returned from here.
const router = Router();

function sendImage(res, next, promise) {
  return promise
    .then(({ data, mimeType }) => {
      res.set("Content-Type", mimeType);
      res.set("Cache-Control", "public, max-age=31536000, immutable");
      res.end(data);
    })
    .catch(next);
}

router.get("/", async (_req, res, next) => {
  try {
    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    res.json({ success: true, looks: await looks.listPublishedLooks() });
  } catch (error) {
    next(error);
  }
});

router.get("/featured", async (_req, res, next) => {
  try {
    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    res.json({ success: true, looks: await looks.listPublishedLooks({ featuredOnly: true }) });
  } catch (error) {
    next(error);
  }
});

// Image bytes. Registered before "/:slug" so the path is never read as a slug.
router.get("/images/:imageId/:variant", (req, res, next) => {
  sendImage(res, next, looks.getImageBytes(req.params.imageId, req.params.variant, { publishedOnly: true }));
});

router.get("/:slug", async (req, res, next) => {
  try {
    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    res.json({ success: true, look: await looks.getPublishedLookBySlug(req.params.slug) });
  } catch (error) {
    next(error);
  }
});

export default router;
