import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { PageMeta } from "../components/shared/PageMeta";
import { Seo } from "../components/shared/Seo";
import { SectionHeader } from "../components/shared/SectionHeader";
import { absoluteImageUrl, fetchPublishedLooks } from "../lib/looksApi";

export default function Looks() {
  const [looks, setLooks] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchPublishedLooks().then(setLooks).catch((err) => setError(err.message));
  }, []);

  return (
    <div className="pt-28 pb-24 bg-brand-ivory min-h-screen">
      <PageMeta
        title="Our Looks"
        description="Explore every Look from Shubham Fabrics: curated collections of embroidered, festive and everyday textiles, photographed in full."
      />
      <Seo canonicalPath="/looks" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeader
          subtitle="EXPLORE ALL LOOKS"
          title="Our Looks"
          description="Each Look is a complete collection, shown with every photograph taken for it."
          alignment="center"
        />

        {!looks && !error && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8" aria-busy="true" aria-label="Loading Looks">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-[4/5] bg-brand-cream animate-pulse rounded-sm" />
            ))}
          </div>
        )}

        {error && <p className="text-center text-sm text-brand-charcoal/70 py-16" role="alert">{error}</p>}

        {looks && looks.length === 0 && (
          <p className="text-center font-serif text-xl text-brand-charcoal py-16">New Looks are being prepared. Please check back soon.</p>
        )}

        {looks && looks.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 sm:gap-10">
            {looks.map((look) => (
              <article key={look.id} className="group">
                <Link to={`/looks/${look.slug}`} className="block">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-brand-cream border border-brand-sand/70 shadow-md">
                    {look.cover && (
                      <img
                        src={absoluteImageUrl(look.cover.thumb)}
                        alt={look.cover.altText || `${look.title}, cover image`}
                        width={look.cover.width}
                        height={look.cover.height}
                        loading="lazy"
                        className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                      />
                    )}
                  </div>
                </Link>
                <div className="pt-5 space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.25em] font-semibold text-brand-gold-dark">
                    LOOK {look.lookNumber} · {look.imageCount} {look.imageCount === 1 ? "photograph" : "photographs"}
                  </p>
                  <h2 className="font-serif text-2xl text-brand-charcoal font-normal">
                    <Link to={`/looks/${look.slug}`} className="hover:text-brand-gold-dark transition-colors">{look.title}</Link>
                  </h2>
                  {look.description && <p className="text-sm text-brand-charcoal/70 font-light line-clamp-2">{look.description}</p>}
                  <Link to={`/looks/${look.slug}`} className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] font-semibold text-brand-charcoal hover:text-brand-gold-dark transition-colors">
                    <span>View Look</span>
                    <ArrowRight className="w-3.5 h-3.5 text-brand-gold-dark" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
