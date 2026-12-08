import { Router } from "express";
import * as catalog from "../services/catalog.js";

// Public, read-only. Draft content is never returned from here.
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

function publicJson(handler) {
  return async (req, res, next) => {
    try {
      res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
      res.json({ success: true, ...(await handler(req)) });
    } catch (error) {
      next(error);
    }
  };
}

router.get("/categories", publicJson(async () => ({ categories: await catalog.listTaxonomy("category", { publishedOnly: true }) })));
router.get("/collections", publicJson(async () => ({ collections: await catalog.listTaxonomy("collection", { publishedOnly: true }) })));
router.get("/fabrics", publicJson(async () => ({ fabrics: await catalog.listTaxonomy("fabric", { publishedOnly: true }) })));

router.get("/products", publicJson(async (req) => ({
  products: await catalog.listPublicProducts({
    category: req.query.category,
    collection: req.query.collection,
    fabric: req.query.fabric,
    featured: req.query.featured === "true",
    newArrival: req.query.newArrival === "true",
    bestSeller: req.query.bestSeller === "true",
    fallInLove: req.query.fallInLove === "true",
  }),
})));

// Image bytes. Registered before "/products/:slug" so the path is never read as a slug.
router.get("/images/:imageId/:variant", (req, res, next) => {
  sendImage(res, next, catalog.getProductImageBytes(req.params.imageId, req.params.variant, { publishedOnly: true }));
});

router.get("/products/:slug", publicJson(async (req) => ({ product: await catalog.getPublicProductBySlug(req.params.slug) })));

export default router;
