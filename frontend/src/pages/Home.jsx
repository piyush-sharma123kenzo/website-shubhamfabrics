import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { useEnquiry } from "../context/EnquiryContext";
import { PageMeta } from "../components/shared/PageMeta";
import { LookCarousel } from "../components/looks/LookCarousel";
import { absoluteImageUrl, fetchFeaturedLooks, fetchPublishedLooks } from "../lib/looksApi";
import { fetchHomepage } from "../lib/cmsApi";

// Every section, banner and greeting below comes from the database through /api/cms/homepage.
// Nothing about the copy, images or order is hardcoded here.
export default function Home() {
  const { openEnquiry } = useEnquiry();
  const [looks, setLooks] = useState(null);
  const [looksError, setLooksError] = useState(false);
  const [featuredLooks, setFeaturedLooks] = useState(null);
  const [content, setContent] = useState(null);
  const [contentError, setContentError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchPublishedLooks()
      .then((data) => { if (!cancelled) setLooks(data); })
      .catch(() => { if (!cancelled) { setLooks([]); setLooksError(true); } });
    fetchFeaturedLooks()
      .then((data) => { if (!cancelled) setFeaturedLooks(data); })
      .catch(() => { if (!cancelled) setFeaturedLooks([]); });
    fetchHomepage()
      .then((data) => { if (!cancelled) setContent(data); })
      .catch(() => { if (!cancelled) { setContent({ festival: null, banners: [], sections: [] }); setContentError(true); } });
    return () => { cancelled = true; };
  }, []);

  const sections = content?.sections || [];
  const sectionByKey = Object.fromEntries(sections.map((s) => [s.key, s]));
  const heroLook = featuredLooks?.[0];

  // Keeps the admin's order. Sections switched off in the admin are not in this list.
  const renderers = {
    ABOUT: () => <AboutSection key="ABOUT" section={sectionByKey.ABOUT} heroLook={heroLook} />,
    WORKSHOP: () => <WorkshopSection key="WORKSHOP" section={sectionByKey.WORKSHOP} />,
    TRENDING: () => <TrendingSection key="TRENDING" section={sectionByKey.TRENDING} featuredLooks={featuredLooks} />,
    PRIVATE_VIEWING: () => <PrivateViewingSection key="PRIVATE_VIEWING" section={sectionByKey.PRIVATE_VIEWING} openEnquiry={openEnquiry} />,
    VALUES: () => <ValuesSection key="VALUES" section={sectionByKey.VALUES} />,
    SHOWROOM: () => <ShowroomSection key="SHOWROOM" section={sectionByKey.SHOWROOM} openEnquiry={openEnquiry} />,
  };

  return (
    <>
      <PageMeta
        title="Digital Showroom & Premium Textiles"
        description="Shubham Fabrics India Private Limited. Premium Indian textiles, traditional women's wear, suit sets, and pure fabrics digital showroom in Noida."
      />

      {content?.festival && <FestivalBand festival={content.festival} />}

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

      {content?.banners?.map((banner) => <BannerBand key={banner.id} banner={banner} />)}

      {contentError && (
        <p className="py-6 text-center text-sm text-brand-charcoal/70">Please refresh the page to see the latest from our showroom.</p>
      )}

      {sections.map((section) => renderers[section.key]?.())}
    </>
  );
}

function FestivalBand({ festival }) {
  const style = festival.background
    ? { backgroundImage: `linear-gradient(rgba(0,0,0,${festival.overlayOpacity / 100}), rgba(0,0,0,${festival.overlayOpacity / 100})), url(${absoluteImageUrl(festival.background.full)})`, backgroundSize: "cover", backgroundPosition: "center" }
    : { backgroundColor: festival.backgroundColor };
  return (
    <section className="relative py-16 px-4 text-center" style={{ ...style, color: festival.textColor }} aria-label={festival.name}>
      <div className="max-w-3xl mx-auto space-y-4">
        <h2 className="font-serif text-3xl sm:text-4xl font-normal">{festival.headline}</h2>
        {festival.subheading && <p className="text-sm sm:text-base opacity-90">{festival.subheading}</p>}
        {festival.greeting && <p className="text-sm opacity-80 leading-relaxed">{festival.greeting}</p>}
        {festival.ctaLabel && festival.ctaUrl && (
          <CtaLink to={festival.ctaUrl} label={festival.ctaLabel} />
        )}
      </div>
    </section>
  );
}

function BannerBand({ banner }) {
  const overlay = `${banner.overlayColor}${Math.round((banner.overlayOpacity / 100) * 255).toString(16).padStart(2, "0")}`;
  const gradient =
    banner.gradient === "BOTTOM" ? `linear-gradient(to top, ${overlay}, transparent)` :
    banner.gradient === "LEFT" ? `linear-gradient(to right, ${overlay}, transparent)` : null;
  const justify = { LEFT: "flex-start", CENTER: "center", RIGHT: "flex-end" }[banner.alignment];
  const vertical = { TOP: "flex-start", CENTER: "center", BOTTOM: "flex-end" }[banner.verticalPosition];
  return (
    <section
      className="relative w-full overflow-hidden"
      style={{ backgroundColor: banner.backgroundColor, color: banner.textColor, minHeight: banner.heightDesktop }}
      aria-label={banner.internalName}
    >
      {banner.background && (
        <img src={absoluteImageUrl(banner.background.full)} alt={banner.background.altText || ""} className="absolute inset-0 w-full h-full object-cover" />
      )}
      <div className="absolute inset-0" style={{ backgroundColor: banner.background ? overlay : undefined, backgroundImage: gradient || undefined }} />
      <div className="relative flex w-full flex-col p-8 sm:p-16" style={{ minHeight: banner.heightDesktop, alignItems: justify, justifyContent: vertical, textAlign: banner.alignment.toLowerCase() }}>
        {banner.eyebrow && <p className="text-xs tracking-[0.25em] uppercase font-semibold opacity-90">{banner.eyebrow}</p>}
        <h2 className="mt-3 font-serif leading-tight" style={{ fontSize: `${banner.headingSize}px`, fontWeight: banner.fontWeight }}>{banner.heading}</h2>
        {banner.subheading && <p className="mt-3 max-w-xl" style={{ fontSize: `${banner.subheadingSize}px` }}>{banner.subheading}</p>}
        {banner.message && <p className="mt-3 max-w-xl text-sm opacity-90">{banner.message}</p>}
        {banner.ctaLabel && banner.ctaUrl && (
          <div className="mt-6">
            <CtaLink to={banner.ctaUrl} label={banner.ctaLabel} />
          </div>
        )}
      </div>
    </section>
  );
}

// Internal links use the router; other addresses open normally.
function CtaLink({ to, label }) {
  const className = "inline-flex items-center gap-2 px-7 py-3 border border-current text-xs uppercase tracking-[0.2em] font-semibold hover:opacity-80 transition-opacity";
  if (to.startsWith("/")) return <Link to={to} className={className}>{label}</Link>;
  return <a href={to} target="_blank" rel="noopener noreferrer" className={className}>{label}</a>;
}

function AboutSection({ section, heroLook }) {
  // The side image is the first featured Look from the admin console.
  const heroCoverSrc = heroLook?.cover ? absoluteImageUrl(heroLook.cover.full) : "";
  const imageSrc = section.image ? absoluteImageUrl(section.image.full) : heroCoverSrc;
  const imageAlt = section.image?.altText || heroLook?.cover?.altText || heroLook?.title || "";
  return (
    <section className="py-20 md:py-28 bg-brand-ivory overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-5">
            <div className="relative aspect-[3/4] sm:aspect-[4/5] max-w-md mx-auto rounded-sm overflow-hidden shadow-2xl border border-brand-sand/80 bg-brand-charcoal group">
              {imageSrc && (
                <img src={imageSrc} alt={imageAlt} className="w-full h-full object-cover object-top transform group-hover:scale-105 transition-transform duration-1000" />
              )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6 relative">
            <div className="absolute right-0 top-0 opacity-10 pointer-events-none transform translate-x-8 -translate-y-8 hidden sm:block">
              <svg width="240" height="240" viewBox="0 0 200 200" fill="none" stroke="#C5A880" strokeWidth="1.5">
                <path d="M100 20 C60 60 40 100 40 160 C100 160 140 140 180 100 C140 60 140 20 100 20 Z" />
                <path d="M100 20 C100 80 120 120 160 140" />
              </svg>
            </div>
            <SectionEyebrow>{section.eyebrow}</SectionEyebrow>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-brand-charcoal font-normal leading-tight">{section.heading}</h2>
            {section.body && <p className="text-sm sm:text-base text-brand-charcoal/75 leading-relaxed font-light">{section.body}</p>}
            {section.ctaLabel && section.ctaUrl && (
              <div className="pt-2">
                <Link to={section.ctaUrl} className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-semibold text-brand-charcoal hover:text-brand-gold-dark transition-colors group">
                  <span>{section.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1.5 transition-transform text-brand-gold-dark" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function WorkshopSection({ section }) {
  return (
    <section className="py-24 bg-brand-ivory border-t border-brand-sand/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
          <div>
            <SectionEyebrow>{section.eyebrow}</SectionEyebrow>
            <h2 className="text-3xl sm:text-4xl font-serif text-brand-charcoal font-normal">{section.heading}</h2>
          </div>
          {section.ctaLabel && section.ctaUrl && (
            <Link to={section.ctaUrl} className="mt-4 md:mt-0 text-xs uppercase tracking-[0.2em] font-medium text-brand-charcoal hover:text-brand-gold-dark transition-colors inline-flex items-center gap-1.5">
              <span>{section.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 text-brand-gold-dark" />
            </Link>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {section.items.map((photo) => {
            const src = photo.image ? absoluteImageUrl(photo.image.full) : photo.imagePath;
            if (!src) return null;
            return (
              <figure key={photo.id} className="relative m-0 aspect-[4/3] md:aspect-[3/4] overflow-hidden rounded-sm bg-brand-charcoal group shadow-lg border border-brand-sand/70">
                <img src={src} alt={photo.image?.altText || photo.title || photo.caption || ""} loading="lazy" className="w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-700" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <figcaption className="absolute bottom-4 sm:bottom-5 inset-x-4 sm:inset-x-5 text-brand-ivory">
                  {photo.label && <span className="block text-[10px] uppercase tracking-[0.25em] font-medium text-brand-gold-light">{photo.label}</span>}
                  {photo.caption && <p className="font-serif text-sm sm:text-base font-light mt-1">{photo.caption}</p>}
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function TrendingSection({ section, featuredLooks }) {
  // Hidden until the Looks have loaded, and when no Look is featured.
  if (featuredLooks !== null && featuredLooks.length === 0) return null;
  return (
    <section className="py-24 bg-brand-cream/60 border-t border-brand-sand" aria-labelledby="trending-looks-heading">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
          <div>
            <SectionEyebrow>{section.eyebrow}</SectionEyebrow>
            <h2 id="trending-looks-heading" className="text-3xl sm:text-4xl font-serif text-brand-charcoal font-normal">{section.heading}</h2>
          </div>
          {section.ctaLabel && section.ctaUrl && (
            <Link to={section.ctaUrl} className="mt-4 md:mt-0 text-xs uppercase tracking-[0.2em] font-medium text-brand-charcoal hover:text-brand-gold-dark transition-colors inline-flex items-center gap-1.5">
              <span>{section.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 text-brand-gold-dark" />
            </Link>
          )}
        </div>

        {featuredLooks === null && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6" aria-busy="true" aria-label="Loading featured Looks">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="aspect-[4/5] bg-brand-cream animate-pulse rounded-sm" />
            ))}
          </div>
        )}

        {featuredLooks && featuredLooks.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {featuredLooks.slice(0, 4).map((look) => (
              <Link key={look.id} to={`/looks/${look.slug}`} className="group block">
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
                <p className="mt-4 text-[10px] uppercase tracking-[0.25em] font-semibold text-brand-gold-dark">LOOK {look.lookNumber}</p>
                <h3 className="mt-1 font-serif text-lg sm:text-xl text-brand-charcoal font-normal group-hover:text-brand-gold-dark transition-colors">
                  {look.title}
                </h3>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function PrivateViewingSection({ section, openEnquiry }) {
  return (
    <section className="py-24 bg-brand-ivory border-t border-brand-sand" aria-labelledby="private-viewing-heading">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-6">
        <div className="flex items-center justify-center gap-3">
          <span className="w-8 h-[1px] bg-brand-gold" />
          <p className="text-xs tracking-[0.25em] uppercase font-semibold text-brand-gold-dark">{section.eyebrow}</p>
          <span className="w-8 h-[1px] bg-brand-gold" />
        </div>
        <h2 id="private-viewing-heading" className="text-3xl sm:text-4xl font-serif text-brand-charcoal font-normal">{section.heading}</h2>
        {section.body && <p className="text-sm sm:text-base text-brand-charcoal/75 leading-relaxed font-light">{section.body}</p>}
        {section.ctaLabel && (
          section.ctaUrl ? (
            <Link to={section.ctaUrl} className="inline-block px-8 py-3.5 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm hover:bg-brand-gold-dark transition-colors shadow-sm">
              {section.ctaLabel}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openEnquiry({ item: "Private Viewing", type: "General" })}
              className="px-8 py-3.5 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm hover:bg-brand-gold-dark transition-colors shadow-sm"
            >
              {section.ctaLabel}
            </button>
          )
        )}
      </div>
    </section>
  );
}

function ValuesSection({ section }) {
  return (
    <section className="py-16 bg-brand-cream/80 border-b border-brand-sand">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="text-center text-[10px] uppercase tracking-[0.3em] font-semibold text-brand-gold-dark mb-10">{section.eyebrow}</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {section.items.map((item) => (
            <div key={item.id} className="flex flex-col items-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-brand-sand/60 text-brand-gold-dark flex items-center justify-center border border-brand-gold/30">
                <Sparkles className="w-5 h-5 stroke-[1.5]" />
              </div>
              <h3 className="font-serif text-base sm:text-lg font-medium text-brand-charcoal">{item.title}</h3>
              {item.caption && <p className="text-xs text-brand-charcoal/70 leading-relaxed max-w-xs">{item.caption}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ShowroomSection({ section, openEnquiry }) {
  return (
    <section className="py-20 bg-brand-charcoal text-brand-ivory border-t border-brand-sand/30">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
        <span className="text-xs uppercase tracking-[0.3em] font-semibold text-brand-gold-light">{section.eyebrow}</span>
        <h2 className="text-3xl sm:text-4xl font-serif font-normal text-brand-ivory">{section.heading}</h2>
        {section.body && <p className="text-sm text-brand-ivory/70 max-w-xl mx-auto leading-relaxed">{section.body}</p>}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          {section.ctaLabel && section.ctaUrl && (
            <Link to={section.ctaUrl} className="px-8 py-3.5 bg-brand-gold hover:bg-brand-gold-light text-brand-dark text-xs uppercase tracking-[0.2em] font-semibold transition-colors rounded-sm shadow-lg">
              {section.ctaLabel}
            </Link>
          )}
          <button
            type="button"
            onClick={() => openEnquiry({ item: "Showroom Visit" })}
            className="px-8 py-3.5 bg-transparent border border-brand-gold/50 text-brand-ivory hover:bg-white/10 text-xs uppercase tracking-[0.2em] font-semibold transition-colors rounded-sm"
          >
            Submit an Enquiry
          </button>
        </div>
      </div>
    </section>
  );
}

function SectionEyebrow({ children }) {
  if (!children) return null;
  return (
    <div className="flex items-center gap-3 mb-2">
      <span className="w-8 h-[1px] bg-brand-gold" />
      <p className="text-xs tracking-[0.25em] uppercase font-semibold text-brand-gold-dark">{children}</p>
    </div>
  );
}
