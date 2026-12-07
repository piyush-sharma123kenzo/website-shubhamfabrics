import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { absoluteImageUrl } from "../../lib/looksApi";

const INTERVAL_MS = 6500;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// Rotating presentation of published Looks. Auto-rotation pauses on hover, focus and touch,
// and never starts when the visitor asks for reduced motion.
export function LookCarousel({ looks }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(prefersReducedMotion);
  const count = looks.length;
  const timer = useRef(null);

  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return undefined;
    const handler = (event) => setReduced(event.matches);
    query.addEventListener("change", handler);
    return () => query.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || reduced) return undefined;
    timer.current = setInterval(() => setIndex((current) => (current + 1) % count), INTERVAL_MS);
    return () => clearInterval(timer.current);
  }, [count, paused, reduced]);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  if (count === 0) return null;

  const go = (next) => setIndex(((next % count) + count) % count);
  const look = looks[index];

  return (
    <section
      className="relative h-screen min-h-[640px] w-full bg-brand-dark overflow-hidden text-brand-ivory"
      aria-roledescription="carousel"
      aria-label="Our Looks"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      {looks.map((item, i) => (
        <div
          key={item.id}
          aria-hidden={i !== index}
          className={`absolute inset-0 ${reduced ? "" : "transition-opacity duration-1000 ease-in-out"} ${i === index ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        >
          {item.cover && (
            <img
              src={absoluteImageUrl(item.cover.full)}
              alt={item.cover.altText || `${item.title}, cover image`}
              width={item.cover.width}
              height={item.cover.height}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
              className="absolute inset-0 w-full h-full object-cover object-[50%_15%] brightness-[0.85]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/15 to-transparent" />
        </div>
      ))}

      <div className="relative z-10 h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center pt-16">
        <div className="max-w-2xl" key={look.id}>
          {look.title.trim().toLowerCase() !== `look ${look.lookNumber}` && (
            <span className={`inline-block text-xs md:text-sm font-semibold tracking-[0.3em] uppercase text-brand-gold-light mb-4 ${reduced ? "" : "animate-fade-in"}`}>
              LOOK {look.lookNumber}
            </span>
          )}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-serif font-normal tracking-tight leading-[1.08] mb-4 text-brand-ivory drop-shadow-sm">
            {look.title}
          </h1>
          {look.description && (
            <p className="text-xs sm:text-sm text-brand-ivory/80 max-w-lg mb-8 leading-relaxed font-light line-clamp-3">
              {look.description}
            </p>
          )}
          <Link
            to={`/looks/${look.slug}`}
            className="px-8 py-3.5 bg-brand-ivory text-brand-charcoal text-xs uppercase tracking-[0.2em] font-semibold hover:bg-brand-gold-light hover:text-brand-dark transition-all duration-300 inline-flex items-center gap-2 rounded-sm shadow-xl"
          >
            <span>View Look {look.lookNumber}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {count > 1 && (
        <div className="absolute bottom-10 right-6 sm:right-12 z-20 flex items-center gap-6 text-xs tracking-widest text-brand-ivory/80">
          <div className="flex items-center gap-2" role="group" aria-label="Choose a Look">
            {looks.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show LOOK ${item.lookNumber}`}
                aria-current={i === index}
                className={`h-1.5 rounded-full transition-all ${i === index ? "w-8 bg-brand-ivory" : "w-3 bg-white/40 hover:bg-white/70"}`}
              />
            ))}
          </div>
          <span className="font-serif text-sm">{`${String(index + 1).padStart(2, "0")}  /  ${String(count).padStart(2, "0")}`}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => go(index - 1)}
              className="p-2 rounded-full border border-white/30 hover:border-white hover:bg-white/10 transition-colors"
              aria-label="Previous Look"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              className="p-2 rounded-full border border-white/30 hover:border-white hover:bg-white/10 transition-colors"
              aria-label="Next Look"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
