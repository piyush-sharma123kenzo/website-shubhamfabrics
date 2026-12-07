import { useEffect } from "react";

export function PageMeta({ title, description }) {
  useEffect(() => {
    const fullTitle = title
      ? `${title} | SHUBHAM FABRICS INDIA PRIVATE LIMITED`
      : "SHUBHAM FABRICS INDIA PRIVATE LIMITED | Premium Textiles & Traditional Women’s Fashion";
    document.title = fullTitle;

    if (description) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute("content", description);
    }

    window.scrollTo(0, 0);
  }, [title, description]);

  return null;
}
