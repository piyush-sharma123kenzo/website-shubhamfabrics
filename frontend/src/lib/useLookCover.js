import { useEffect, useState } from "react";
import { absoluteImageUrl, fetchLookBySlug } from "./looksApi";

// Returns the full-size cover image URL of a Look from the database, or "" while loading.
export function useLookCover(lookSlug) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    if (!lookSlug) return undefined;
    let cancelled = false;
    fetchLookBySlug(lookSlug)
      .then((look) => {
        const cover = look.images.find((image) => image.isCoverImage) || look.images[0];
        if (!cancelled && cover) setSrc(absoluteImageUrl(cover.full));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lookSlug]);

  return src;
}
