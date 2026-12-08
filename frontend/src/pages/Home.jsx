import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { products } from "../data/products";
import { useEnquiry } from "../context/EnquiryContext";
import { PageMeta } from "../components/shared/PageMeta";
import { ProductCard } from "../components/shared/ProductCard";
import { valueProps, workshopStrip } from "../components/home/homeData";
import { LookCarousel } from "../components/looks/LookCarousel";
import { fetchPublishedLooks } from "../lib/looksApi";
import { useLookCover } from "../lib/useLookCover";

export default function Home() {
  const { openEnquiry } = useEnquiry();
  const [looks, setLooks] = useState(null);
  const [looksError, setLooksError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchPublishedLooks()
      .then((data) => { if (!cancelled) setLooks(data); })
      .catch(() => { if (!cancelled) { setLooks([]); setLooksError(true); } });
    return () => { cancelled = true; };
  }, []);

  const coordEdit = products.filter((product) =>
    ["co-ord-02", "co-ord-03"].includes(product.id),
  );
  // The cover comes from the Look linked to this product, so no Look slug is hardcoded here.
  const jadeProduct = products.find((product) => product.id === "co-ord-03");
  const jadeCoverSrc = useLookCover(jadeProduct?.lookSlug);

  return (
    <>
      <PageMeta
        title="Digital Showroom & Premium Textiles"
        description="Shubham Fabrics India Private Limited. Premium Indian textiles, traditional women's wear, suit sets, and pure fabrics digital showroom in Noida."
      />

      {looks === null && (
        <section className="h-screen min-h-[640px] w-full bg-brand-dark" aria-busy="true" aria-label="Loading Looks" />
      )}
      {looks && looks.length > 0 && <LookCarousel looks={looks} />}
      {looks && looks.length === 0 && (
        <section className="h-screen min-h-[640px] w-full bg-brand-dark text-brand-ivory flex items-center justify-center text-center px-6">
          <div className="space-y-4">
            <span className="block text-xs tracking-[0.3em] uppercase font-semibold text-brand-gold-light">SHUBHAM FABRICS INDIA PRIVATE LIMITED</span>
            <h1 className="font-serif text-4xl sm:text-6xl text-brand-ivory">Weaving Quality, Creating Trust</h1>
            {looksError && <p className="text-sm text-brand-ivory/70">Please refresh the page to see our Looks.</p>}
          </div>
        </section>
      )}

      <section className="py-20 md:py-28 bg-brand-ivory overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-5">
              <div className="relative aspect-[3/4] sm:aspect-[4/5] max-w-md mx-auto rounded-sm overflow-hidden shadow-2xl border border-brand-sand/80 bg-brand-charcoal group">
                {jadeCoverSrc && (
                  <img
                    src={jadeCoverSrc}
                    alt={jadeProduct?.name ?? ""}
                    className="w-full h-full object-cover object-top transform group-hover:scale-105 transition-transform duration-1000"
                  />
                )}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6 relative">
              <div className="absolute right-0 top-0 opacity-10 pointer-events-none transform translate-x-8 -translate-y-8 hidden sm:block">
                <svg
                  width="240"
                  height="240"
                  viewBox="0 0 200 200"
                  fill="none"
                  stroke="#C5A880"
                  strokeWidth="1.5"
                >
                  <path d="M100 20 C60 60 40 100 40 160 C100 160 140 140 180 100 C140 60 140 20 100 20 Z" />
                  <path d="M100 20 C100 80 120 120 160 140" />
                </svg>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-[1px] bg-brand-gold" />
                <span className="text-xs tracking-[0.25em] uppercase font-semibold text-brand-gold-dark">
                  OUR WORLD
                </span>
              </div>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-brand-charcoal font-normal leading-tight">
                Where timeless fabrics meet contemporary expression.
              </h2>
              <p className="text-sm sm:text-base text-brand-charcoal/75 leading-relaxed font-light">
                Shubham Fabrics brings together quality textiles, thoughtful design, and Indian craftsmanship to create pieces that celebrate tradition and inspire modern living. We believe authentic textiles carry a living heritage of handlooms, dyes, and tactile elegance.
              </p>
              <div className="pt-2">
                <Link
                  to="/about-us"
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-semibold text-brand-charcoal hover:text-brand-gold-dark transition-colors group"
                >
                  <span>Learn More</span>
                  <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1.5 transition-transform text-brand-gold-dark" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-24 bg-brand-ivory border-t border-brand-sand/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="w-8 h-[1px] bg-brand-gold" />
                <p className="text-xs tracking-[0.25em] uppercase font-semibold text-brand-gold-dark">
                  INSIDE THE WORKSHOP</p>
              </div>
              <h2 className="text-3xl sm:text-4xl font-serif text-brand-charcoal font-normal">
                Crafted by hand, finished with precision.
              </h2>
            </div>
            <Link
              to="/about-us"
              className="mt-4 md:mt-0 text-xs uppercase tracking-[0.2em] font-medium text-brand-charcoal hover:text-brand-gold-dark transition-colors inline-flex items-center gap-1.5"
            >
              <span>Meet Our Story</span>
              <ArrowRight className="w-3.5 h-3.5 text-brand-gold-dark" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {workshopStrip.map((photo) => (
              <figure
                key={photo.src}
                className="relative m-0 aspect-[4/3] md:aspect-[3/4] overflow-hidden rounded-sm bg-brand-charcoal group shadow-lg border border-brand-sand/70"
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading="lazy"
                  className="w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <figcaption className="absolute bottom-4 sm:bottom-5 inset-x-4 sm:inset-x-5 text-brand-ivory">
                  <span className="block text-[10px] uppercase tracking-[0.25em] font-medium text-brand-gold-light">
                    {photo.label}
                  </span>
                  <p className="font-serif text-sm sm:text-base font-light mt-1">{photo.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 bg-brand-cream/60 border-t border-brand-sand">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="w-8 h-[1px] bg-brand-gold" />
                <p className="text-xs tracking-[0.25em] uppercase font-semibold text-brand-gold-dark">
                  CO-ORD EDIT
                </p>
              </div>
              <h2 className="text-3xl sm:text-4xl font-serif text-brand-charcoal font-normal">
                Embroidered co-ords, in two colourways.
              </h2>
            </div>
            <Link
              to="/clothing/co-ord-sets"
              className="mt-4 md:mt-0 text-xs uppercase tracking-[0.2em] font-medium text-brand-charcoal hover:text-brand-gold-dark transition-colors inline-flex items-center gap-1.5"
            >
              <span>View All Co-ords</span>
              <ArrowRight className="w-3.5 h-3.5 text-brand-gold-dark" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 max-w-4xl mx-auto">
            {coordEdit.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-brand-cream/80 border-b border-brand-sand">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-[10px] uppercase tracking-[0.3em] font-semibold text-brand-gold-dark mb-10">
            CRAFTED WITH PURPOSE
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {valueProps.map((item) => (
              <div key={item.title} className="flex flex-col items-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-brand-sand/60 text-brand-gold-dark flex items-center justify-center border border-brand-gold/30">
                  <Sparkles className="w-5 h-5 stroke-[1.5]" />
                </div>
                <h3 className="font-serif text-base sm:text-lg font-medium text-brand-charcoal">
                  {item.title}
                </h3>
                <p className="text-xs text-brand-charcoal/70 leading-relaxed max-w-xs">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 bg-brand-charcoal text-brand-ivory border-t border-brand-sand/30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <span className="text-xs uppercase tracking-[0.3em] font-semibold text-brand-gold-light">
            VISIT OUR DIGITAL SHOWROOM & NOIDA LOCATION
          </span>
          <h2 className="text-3xl sm:text-4xl font-serif font-normal text-brand-ivory">
            Experience the Fabrics in Person
          </h2>
          <p className="text-sm text-brand-ivory/70 max-w-xl mx-auto leading-relaxed">
            Our showroom in Sector-57, Noida welcomes bespoke enquiries, bulk textile sourcing inquiries, and appointments.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              to="/contact"
              className="px-8 py-3.5 bg-brand-gold hover:bg-brand-gold-light text-brand-dark text-xs uppercase tracking-[0.2em] font-semibold transition-colors rounded-sm shadow-lg"
            >
              Showroom Location & Directions
            </Link>
            <button
              onClick={() => openEnquiry({ item: "Showroom Visit" })}
              className="px-8 py-3.5 bg-transparent border border-brand-gold/50 text-brand-ivory hover:bg-white/10 text-xs uppercase tracking-[0.2em] font-semibold transition-colors rounded-sm"
            >
              Submit an Enquiry
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
