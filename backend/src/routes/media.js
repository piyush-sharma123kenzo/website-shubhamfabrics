import { Router } from "express";
import * as media from "../services/media.js";

// Public image delivery. The version in the address changes whenever an image is replaced,
// so the long cache lifetime never serves an old picture.
const router = Router();

router.get("/:id/:version/:variant", async (req, res, next) => {
  try {
    const { data, mimeType } = await media.getMediaBytes(req.params.id, req.params.variant);
    res.set("Content-Type", mimeType);
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.end(data);
  } catch (error) {
    next(error);
  }
});

export default router;
