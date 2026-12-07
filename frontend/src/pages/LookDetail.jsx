import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PageMeta } from "../components/shared/PageMeta";
import { Seo } from "../components/shared/Seo";
import { LookLightbox } from "../components/looks/LookLightbox";
import { absoluteImageUrl, fetchLookBySlug } from "../lib/looksApi";
import { useEnquiry } from "../context/EnquiryContext";

export default function LookDetail() {
  const { slug } = useParams();
  const [look, setLook] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | notfound | error
  const [viewerIndex, setViewerIndex] = useState(null);
  const { openEnquiry } = useEnquiry();

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    setLook(null);
    fetchLookBySlug(slug)
      .then((data) => {
        if (cancelled) return;
        setLook(data);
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

  // Only this Look's images are passed to the viewer.
  const viewerImages = useMemo(
    () => (look ? look.images.map((image) => ({ fullUrl: absoluteImageUrl(image.full), altText: image.altText })) : []),
    [look],
  );

  if (state === "loading") {
    return (
      <div className="pt-32 pb-24 min-h-screen bg-brand-ivory" aria-busy="true" aria-label="Loading Look">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="aspect-[4/5] bg-brand-cream animate-pulse rounded-sm max-w-3xl mx-auto" />
        </div>
      </div>
    );
  }

  if (state === "notfound") {
    return (
      <div className="pt-32 pb-24 min-h-screen bg-brand-ivory text-center px-6">
        <PageMeta title="Look not found" description="This Look is not available." />
        <h1 className="font-serif text-4xl text-brand-charcoal">This Look is not available</h1>
        <p className="mt-4 text-sm text-brand-charcoal/70">It may have been moved or is still being prepared.</p>
        <Link to="/looks" className="inline-block mt-8 px-8 py-3.5 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm">
          Back to All Looks
        </Link>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="pt-32 pb-24 min-h-screen bg-brand-ivory text-center px-6">
        <h1 className="font-serif text-3xl text-brand-charcoal">We could not load this Look</h1>
        <p className="mt-4 text-sm text-brand-charcoal/70" role="alert">Please refresh the page or try again shortly.</p>
        <Link to="/looks" className="inline-block mt-8 text-xs uppercase tracking-[0.2em] font-semibold text-brand-charcoal">Back to All Looks</Link>
      </div>
    );
  }

  const cover = look.images.find((image) => image.isCoverImage) || look.images[0];
  const coverUrl = cover ? absoluteImageUrl(cover.full) : "";

  return (
    <div className="pt-28 pb-24 bg-brand-ivory min-h-screen">
      <PageMeta title={`${look.title} — Look ${look.lookNumber}`} description={look.description || `${look.title}, a Look from Shubham Fabrics.`} />
      <Seo canonicalPath={`/looks/${look.slug}`} image={coverUrl} imageAlt={cover?.altText || look.title} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link to="/looks" className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-medium text-brand-muted hover:text-brand-charcoal transition-colors">
          <ArrowLeft className="w-4 h-4" />
          <span>All Looks</span>
        </Link>

        <header className="mt-8 mb-10 max-w-3xl">
          <p className="text-xs uppercase tracking-[0.25em] font-semibold text-brand-gold-dark">LOOK {look.lookNumber}</p>
          <h1 className="mt-3 text-4xl sm:text-5xl lg:text-6xl font-serif text-brand-charcoal font-normal leading-tight">{look.title}</h1>
          {look.description && <p className="mt-5 text-sm sm:text-base text-brand-charcoal/75 leading-relaxed font-light whitespace-pre-line">{look.description}</p>}
          <button
            type="button"
            onClick={() => openEnquiry({ item: `Look ${look.lookNumber}: ${look.title}`, type: "General" })}
            className="mt-8 px-8 py-3.5 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm hover:bg-brand-gold-dark transition-colors shadow-sm"
          >
            Enquire About This Look
          </button>
        </header>

        {cover && (
          <button
            type="button"
            onClick={() => setViewerIndex(look.images.indexOf(cover))}
            className="block w-full max-w-3xl mx-auto aspect-[4/5] overflow-hidden rounded-sm bg-brand-cream shadow-xl border border-brand-sand mb-12 cursor-zoom-in"
            aria-label={`View cover image of ${look.title} larger`}
          >
            <img src={coverUrl} alt={cover.altText || `${look.title}, cover image`} width={cover.width} height={cover.height} fetchPriority="high" className="w-full h-full object-cover object-top" />
          </button>
        )}

        <h2 className="sr-only">All images in {look.title}</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-6">
          {look.images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setViewerIndex(index)}
              className="group relative aspect-[4/5] overflow-hidden rounded-sm bg-brand-cream border border-brand-sand/70 cursor-zoom-in"
              aria-label={`Open image ${index + 1} of ${look.images.length} from ${look.title}`}
            >
              <img
                src={absoluteImageUrl(image.thumb)}
                alt={image.altText || `${look.title}, image ${index + 1}`}
                width={image.width}
                height={image.height}
                loading="lazy"
                className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
              />
            </button>
          ))}
        </div>

        <nav className="mt-20 pt-10 border-t border-brand-sand grid grid-cols-2 gap-6" aria-label="Other Looks">
          {look.previous ? (
            <Link to={`/looks/${look.previous.slug}`} className="group text-left">
              <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark">Previous Look</span>
              <span className="mt-2 flex items-center gap-2 font-serif text-xl text-brand-charcoal group-hover:text-brand-gold-dark">
                <ArrowLeft className="w-4 h-4" /> LOOK {look.previous.lookNumber}
              </span>
            </Link>
          ) : <span />}
          {look.next ? (
            <Link to={`/looks/${look.next.slug}`} className="group text-right ml-auto">
              <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark">Next Look</span>
              <span className="mt-2 flex items-center justify-end gap-2 font-serif text-xl text-brand-charcoal group-hover:text-brand-gold-dark">
                LOOK {look.next.lookNumber} <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
          ) : <span />}
        </nav>
      </div>

      {viewerIndex !== null && (
        <LookLightbox
          images={viewerImages}
          index={viewerIndex}
          onIndex={setViewerIndex}
          onClose={() => setViewerIndex(null)}
          title={look.title}
        />
      )}
    </div>
  );
}
