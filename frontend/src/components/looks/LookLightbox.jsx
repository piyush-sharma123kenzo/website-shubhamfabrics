import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";

// Full-screen viewer for one Look. It only receives that Look's images, so it cannot show another Look.
export function LookLightbox({ images, index, onIndex, onClose, title }) {
  const [zoomed, setZoomed] = useState(false);
  const count = images.length;
  const current = images[index];

  useEffect(() => {
    setZoomed(false);
  }, [index]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") onIndex((index - 1 + count) % count);
      if (event.key === "ArrowRight") onIndex((index + 1) % count);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [count, index, onClose, onIndex]);

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-brand-dark/95 backdrop-blur-sm flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`${title}, image ${index + 1} of ${count}`}
    >
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 text-brand-ivory/80">
        <span className="text-xs uppercase tracking-[0.2em]">{`${index + 1} / ${count}`}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            aria-label={zoomed ? "Zoom out" : "Zoom in"}
          >
            {zoomed ? <ZoomOut className="w-5 h-5" /> : <ZoomIn className="w-5 h-5" />}
          </button>
          <button type="button" onClick={onClose} className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors" aria-label="Close viewer">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 flex items-center justify-center px-12 sm:px-20 overflow-auto">
        {count > 1 && (
          <button
            type="button"
            onClick={() => onIndex((index - 1 + count) % count)}
            className="absolute left-3 sm:left-6 z-10 p-3 rounded-full bg-white/10 hover:bg-white/20 text-brand-ivory transition-colors"
            aria-label="Previous image"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        <img
          src={current.fullUrl}
          alt={current.altText || `${title}, image ${index + 1}`}
          onClick={() => setZoomed((z) => !z)}
          className={`max-h-[80vh] rounded-sm shadow-2xl transition-transform duration-300 ${zoomed ? "scale-150 cursor-zoom-out" : "cursor-zoom-in"} w-auto object-contain`}
        />
        {count > 1 && (
          <button
            type="button"
            onClick={() => onIndex((index + 1) % count)}
            className="absolute right-3 sm:right-6 z-10 p-3 rounded-full bg-white/10 hover:bg-white/20 text-brand-ivory transition-colors"
            aria-label="Next image"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>
    </div>
  );
}
