import { useEffect } from "react";

// Sets canonical and social-sharing tags for a page. Tags are created when missing and updated when present.
function upsert(selector, create, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
}

export function Seo({ canonicalPath, image, imageAlt }) {
  useEffect(() => {
    const url = `${window.location.origin}${canonicalPath || window.location.pathname}`;
    upsert('link[rel="canonical"]', () => document.createElement("link"), { rel: "canonical", href: url });
    upsert('meta[property="og:url"]', () => document.createElement("meta"), { property: "og:url", content: url });
    if (image) {
      upsert('meta[property="og:image"]', () => document.createElement("meta"), { property: "og:image", content: image });
      upsert('meta[name="twitter:image"]', () => document.createElement("meta"), { name: "twitter:image", content: image });
      if (imageAlt) upsert('meta[property="og:image:alt"]', () => document.createElement("meta"), { property: "og:image:alt", content: imageAlt });
    }
  }, [canonicalPath, image, imageAlt]);
  return null;
}
