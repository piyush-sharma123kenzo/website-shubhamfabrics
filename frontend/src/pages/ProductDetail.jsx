import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight, ChevronRight, Maximize2, MessageSquare } from "lucide-react";
import { PageMeta } from "../components/shared/PageMeta";
import ImageGallery from "../components/product/ImageGallery";
import { useEnquiry } from "../context/EnquiryContext";
import { fetchProductBySlug } from "../lib/catalogApi";
import { absoluteImageUrl } from "../lib/looksApi";

export default function ProductDetail() {
  const { slug } = useParams();
  const { openEnquiry } = useEnquiry();
  const [product, setProduct] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | notfound | error
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    setProduct(null);
    setActiveIndex(0);
    fetchProductBySlug(slug)
      .then((data) => {
        if (cancelled) return;
        setProduct(data);
        setState("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setState(err.status === 404 ? "notfound" : "error");
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (state === "loading") {
    return (
      <div className="pt-32 pb-24 min-h-screen bg-brand-ivory" aria-busy="true" aria-label="Loading product">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="aspect-[4/5] bg-brand-cream animate-pulse rounded-sm max-w-xl mx-auto" />
        </div>
      </div>
    );
  }

  if (state === "notfound" || state === "error") {
    return (
      <div className="pt-32 pb-24 min-h-screen bg-brand-ivory text-center px-6">
        <h1 className="font-serif text-3xl text-brand-charcoal">
          {state === "notfound" ? "This piece is not available" : "We could not load this piece"}
        </h1>
        <p className="mt-4 text-sm text-brand-charcoal/70">Please browse our other collections.</p>
        <Link to="/clothing" className="inline-block mt-8 text-xs uppercase tracking-[0.2em] font-semibold text-brand-charcoal">Back to Clothing</Link>
      </div>
    );
  }

  // Looks are shown on their own pages, with photos from the database.
  if (product.lookSlug) return <Navigate to={`/looks/${product.lookSlug}`} replace />;

  const images = (product.images || []).map((image) => absoluteImageUrl(image.full));

  return (
    <div className="pt-28 pb-24 bg-brand-ivory min-h-screen">
      <PageMeta
        title={`${product.name} — ${product.collection}`}
        description={product.description}
      />

      <ImageGallery
        isOpen={isLightboxOpen}
        images={images}
        currentIndex={activeIndex}
        onClose={() => setIsLightboxOpen(false)}
        onPrev={() =>
          setActiveIndex((i) => (i - 1 + images.length) % images.length)
        }
        onNext={() => setActiveIndex((i) => (i + 1) % images.length)}
        title={product.name}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav className="flex items-center space-x-2 text-xs uppercase tracking-wider text-brand-muted mb-8 overflow-x-auto">
          <Link to="/" className="hover:text-brand-charcoal">
            Home
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <Link to="/clothing" className="hover:text-brand-charcoal">
            Clothing
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <Link
            to={`/clothing/${product.category}`}
            className="hover:text-brand-charcoal"
          >
            {product.categoryName}
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <span className="text-brand-charcoal font-medium truncate max-w-[200px]">
            {product.name}
          </span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="relative aspect-[4/5] bg-brand-cream rounded-sm overflow-hidden shadow-md group">
              {(images[activeIndex] || images[0]) && (
                <img
                  src={images[activeIndex] || images[0]}
                  alt={`${product.name} view ${activeIndex + 1}`}
                  className="w-full h-full object-cover object-top cursor-zoom-in transition-transform duration-500 hover:scale-105"
                  onClick={() => setIsLightboxOpen(true)}
                />
              )}
              <button
                onClick={() => setIsLightboxOpen(true)}
                className="absolute bottom-4 right-4 p-2.5 bg-brand-dark/70 hover:bg-brand-dark text-brand-ivory rounded-full backdrop-blur-sm transition-colors"
                aria-label="View Fullscreen"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              {product.newArrival && (
                <div className="absolute top-4 left-4">
                  <span className="bg-brand-dark text-brand-ivory text-[10px] uppercase tracking-[0.2em] font-semibold px-3 py-1 rounded-sm">
                    New Arrival
                  </span>
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveIndex(idx)}
                    className={`aspect-[4/5] rounded-sm overflow-hidden border-2 transition-all ${activeIndex === idx ? "border-brand-gold-dark ring-2 ring-brand-gold/30" : "border-transparent opacity-70 hover:opacity-100"}`}
                  >
                    <img
                      src={img}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-28">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-[0.25em] font-semibold text-brand-gold-dark">
                  {product.collection}
                </span>
                <span className="text-brand-muted">•</span>
                <span className="text-xs uppercase tracking-[0.18em] text-brand-muted">
                  {product.categoryName}
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-serif text-brand-charcoal font-medium leading-tight">
                {product.name}
              </h1>
            </div>

            <div className="p-3.5 bg-brand-cream border border-brand-sand rounded-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand-sand/70 text-brand-gold-dark flex items-center justify-center font-serif text-sm font-semibold">
                  {product.fabric?.[0] || "C"}
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-brand-muted">
                    Crafted In
                  </p>
                  <p className="font-serif text-sm sm:text-base text-brand-charcoal font-medium">
                    Pure {product.fabric}
                  </p>
                </div>
              </div>
              <span className="text-[11px] uppercase tracking-wider text-brand-gold-dark font-medium">
                Artisanal Weave
              </span>
            </div>

            <p className="text-sm text-brand-charcoal/80 leading-relaxed font-light">
              {product.description}
            </p>

            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={() => openEnquiry({ item: product.name, type: "Garment" })}
                className="w-full py-4 bg-brand-charcoal hover:bg-brand-gold-dark text-brand-ivory text-xs uppercase tracking-[0.25em] font-semibold rounded-sm shadow-xl transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-brand-gold-light" />
                <span>Enquire About This</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </button>
              <p className="text-center text-[11px] text-brand-muted tracking-wide">
                Direct enquiry to our showroom team at{" "}
                <span className="text-brand-charcoal font-medium">
                  shubhamfabricsindia1@gmail.com
                </span>
              </p>
            </div>

            {product.details && (
              <div className="pt-6 border-t border-brand-sand space-y-3">
                <h4 className="text-xs uppercase tracking-[0.2em] font-semibold text-brand-charcoal">
                  Craftsmanship Highlights
                </h4>
                <ul className="space-y-2 text-xs text-brand-charcoal/80 font-light">
                  {product.details.map((detail, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-gold mt-1.5 shrink-0" />
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {product.careInstructions && (
              <div className="pt-4 border-t border-brand-sand/60">
                <p className="text-xs text-brand-muted">
                  <strong className="text-brand-charcoal font-medium uppercase tracking-wider text-[10px] block mb-1">
                    Care Guidelines
                  </strong>
                  {product.careInstructions}
                </p>
              </div>
            )}
          </div>
        </div>

        <section className="my-20 pt-16 border-t border-brand-sand">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="text-xs uppercase tracking-[0.25em] font-semibold text-brand-gold-dark">
                THE STORY
              </span>
              <h2 className="text-3xl sm:text-4xl font-serif text-brand-charcoal font-normal">
                Heritage Woven in Every Thread
              </h2>
              <p className="text-sm sm:text-base text-brand-charcoal/80 leading-relaxed font-light">
                {product.story || product.description}
              </p>
              <div className="pt-2">
                <button
                  onClick={() =>
                    openEnquiry({ item: product.name, type: "Garment Story" })
                  }
                  className="text-xs uppercase tracking-[0.2em] font-semibold text-brand-gold-dark hover:text-brand-charcoal inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Enquire About Custom Sizing</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="lg:col-span-6 flex justify-center">
              <div className="w-full max-w-md aspect-[3/4] sm:aspect-[4/5] rounded-sm overflow-hidden shadow-xl border border-brand-sand bg-brand-cream">
                {(images[1] || images[0]) && (
                  <img
                    src={images[1] || images[0]}
                    alt={`${product.name} craftsmanship story`}
                    className="w-full h-full object-cover object-top"
                  />
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
