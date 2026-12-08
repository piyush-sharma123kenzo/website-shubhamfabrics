import { useEffect, useState } from "react";
import { fetchAdminImageBlob } from "./lookApi";

// Shows an image the admin is allowed to see, including unpublished drafts.
export function AuthedImage({ imageId, variant = "thumb", alt, className = "", basePath }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url = null;
    let cancelled = false;
    setFailed(false);
    setSrc(null);
    fetchAdminImageBlob(imageId, variant, basePath)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [imageId, variant, basePath]);

  if (failed) {
    return <div className={`flex items-center justify-center bg-brand-cream text-[11px] text-brand-charcoal/60 ${className}`}>Image unavailable</div>;
  }
  if (!src) return <div className={`bg-brand-cream animate-pulse ${className}`} aria-label="Loading image" />;
  return <img src={src} alt={alt} className={className} />;
}
