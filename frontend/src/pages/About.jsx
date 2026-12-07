import { Compass, Feather, ShieldCheck, Sparkles } from "lucide-react";
import { company } from "../data/company";
import { PageMeta } from "../components/shared/PageMeta";
import { SectionHeader } from "../components/shared/SectionHeader";
import { useEnquiry } from "../context/EnquiryContext";

const silkImage = null;
const salwarImage = null;

const workshopPhotos = [
  {
    src: "/workshop/team-at-work-tables.jpg",
    alt: "Artisans working at long tables on embroidered fabric",
    caption: "Team at the Work Tables",
  },
  {
    src: "/workshop/hand-embroidery-finishing.jpg",
    alt: "Artisan hand-finishing embroidery with fine scissors",
    caption: "Hand-Finished Embroidery",
  },
  {
    src: "/workshop/sequin-placement-detail.jpg",
    alt: "Close-up of hands placing sequins on a white fabric",
    caption: "Sequin Placement",
  },
  {
    src: "/workshop/precision-hand-work.jpg",
    alt: "Hands trimming sequin work on a white fabric",
    caption: "Precision Hand Work",
  },
  {
    src: "/workshop/embroidery-machine-heads.jpg",
    alt: "Multi-head embroidery machines stitching across a frame",
    caption: "Multi-Head Embroidery Machines",
  },
  {
    src: "/workshop/embroidery-machine-line.jpg",
    alt: "A long line of embroidery machines in operation",
    caption: "Machine Embroidery Line",
  },
];

const pillars = [
  {
    icon: Sparkles,
    title: "Textile Excellence",
    description:
      "We select yarns and textiles based on natural breathability, weave density, tensile strength, and authentic drape, ensuring each garment stands the test of time.",
  },
  {
    icon: ShieldCheck,
    title: "Indian Artisanal Mastery",
    description:
      "Supporting the traditional heritage of Indian embroideries, hand-block printing, and intricate zari embellishments while adapting them to comfortable modern wear.",
  },
  {
    icon: Compass,
    title: "Thoughtful Silhouettes",
    description:
      "From regal 32-kali anarkalis to minimalist everyday linen co-ords, our cuts are designed for poise, ease of movement, and effortless grace.",
  },
  {
    icon: Feather,
    title: "Personalized Service",
    description:
      "We assist our patrons with custom fabric swatches, sizing advice, and showroom viewings through our direct enquiry service.",
  },
];

export default function About() {
  const { openEnquiry } = useEnquiry();

  return (
    <div className="pt-28 pb-24 bg-brand-ivory min-h-screen">
      <PageMeta
        title="About Us — Our Heritage & Craftsmanship"
        description="Learn about Shubham Fabrics India Private Limited, our textile philosophy, craftsmanship standards, and digital showroom in Noida."
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeader
          subtitle="OUR STORY & PHILOSOPHY"
          title="About Shubham Fabrics"
          description="Where timeless fabrics meet contemporary expression. A legacy of Indian textiles, curated traditional women's wear, and uncompromising craftsmanship."
          alignment="center"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center mb-28">
          <div className="lg:col-span-6 space-y-6">
            <span className="text-xs uppercase tracking-[0.25em] font-semibold text-brand-gold-dark">
              WHO WE ARE
            </span>
            <h2 className="text-3xl sm:text-4xl font-serif text-brand-charcoal font-normal leading-tight">
              A Dedicated Textile House & Traditional Fashion Showroom
            </h2>
            <p className="text-sm sm:text-base text-brand-charcoal/80 leading-relaxed font-light">
              {company.legalName} is established with the commitment to showcase India's rich weaving traditions, master tailoring, and vibrant fabric heritage. Located in Sector-57, Noida, we serve discerning clients who appreciate the tactile luxury of authentic fabrics.
            </p>
            <p className="text-sm text-brand-charcoal/75 leading-relaxed font-light">
              Rather than treating clothing as fast fashion, we design and curate pieces that honor the legacy of Indian craftsmanship—from pure silks and breathable cottons to intricate Chikankari and festive zari weaves.
            </p>
            <div className="pt-2">
              <button
                onClick={() =>
                  openEnquiry({ item: "About Shubham Fabrics", type: "General" })
                }
                className="px-6 py-3 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm hover:bg-brand-gold-dark transition-colors"
              >
                Connect with Our Team
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="absolute -inset-4 bg-gradient-to-tr from-brand-gold/15 via-brand-sand/25 to-transparent rounded-3xl blur-2xl -z-10 pointer-events-none" />
            <div className="grid grid-cols-2 gap-4 sm:gap-6 items-end">
              <div className="relative group">
                <div className="p-2 sm:p-2.5 rounded-t-[90px] sm:rounded-t-[130px] rounded-b-sm border border-brand-gold/40 bg-white/70 shadow-lg backdrop-blur-xs transition-transform duration-500 group-hover:-translate-y-1">
                  <div className="aspect-[3/4] sm:aspect-[4/5] rounded-t-[80px] sm:rounded-t-[120px] rounded-b-xs overflow-hidden bg-brand-cream relative shadow-inner">
                    {silkImage && (
                      <img
                        src={silkImage}
                        alt="Pure Silk Textiles at Shubham Fabrics"
                        className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                    <div className="absolute bottom-3 sm:bottom-4 inset-x-2 sm:inset-x-3 text-center text-brand-ivory">
                      <span className="text-[9px] sm:text-[10px] uppercase tracking-[0.25em] font-medium text-brand-gold-light block">
                        Tactile Origin
                      </span>
                      <p className="font-serif text-xs sm:text-sm font-light text-brand-ivory truncate mt-0.5">
                        Pure Chanderi Silk
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative group sm:-translate-y-6">
                <div className="p-2 sm:p-2.5 rounded-t-[90px] sm:rounded-t-[130px] rounded-b-sm border border-brand-gold/50 bg-white/80 shadow-xl backdrop-blur-xs transition-transform duration-500 group-hover:-translate-y-1">
                  <div className="aspect-[3/4] sm:aspect-[4/5] rounded-t-[80px] sm:rounded-t-[120px] rounded-b-xs overflow-hidden bg-brand-cream relative shadow-inner">
                    {salwarImage && (
                      <img
                        src={salwarImage}
                        alt="Embroidered Yellow Punjabi Salwar Suit"
                        className="w-full h-full object-cover object-top transform group-hover:scale-105 transition-transform duration-700"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                    <div className="absolute bottom-3 sm:bottom-4 inset-x-2 sm:inset-x-3 text-center text-brand-ivory">
                      <span className="text-[9px] sm:text-[10px] uppercase tracking-[0.25em] font-medium text-brand-gold-light block">
                        Showroom Atelier
                      </span>
                      <p className="font-serif text-xs sm:text-sm font-light text-brand-ivory truncate mt-0.5">
                        Heritage Salwar Suit
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <section className="mb-28">
          <SectionHeader
            subtitle="INSIDE THE WORKSHOP"
            title="Crafted by Hand, Finished with Precision"
            description="Every piece passes through the hands of our artisans and the precision of our embroidery machines before it reaches you."
            alignment="center"
          />

          <div className="grid grid-cols-2 md:grid-cols-3 auto-rows-[200px] sm:auto-rows-[260px] gap-3 sm:gap-6">
            {workshopPhotos.map((photo, i) => (
              <figure
                key={photo.src}
                className={`relative m-0 overflow-hidden rounded-sm bg-brand-charcoal group shadow-lg border border-brand-sand/70 ${i === 0 ? "col-span-2 md:col-span-2 md:row-span-2" : ""}`}
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading="lazy"
                  className="w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <figcaption className="absolute bottom-3 sm:bottom-4 inset-x-3 sm:inset-x-4 text-brand-ivory">
                  <span className="block text-[9px] sm:text-[10px] uppercase tracking-[0.25em] font-medium text-brand-gold-light">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <p className="font-serif text-xs sm:text-base font-light mt-0.5">
                    {photo.caption}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <div className="my-24 py-16 px-8 sm:px-12 bg-brand-cream/80 border border-brand-sand rounded-sm">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <span className="text-xs uppercase tracking-[0.25em] font-semibold text-brand-gold-dark block mb-2">
              OUR GUIDING PILLARS
            </span>
            <h3 className="text-3xl sm:text-4xl font-serif text-brand-charcoal font-normal">
              Craftsmanship, Quality & Vision
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="p-6 bg-white border border-brand-sand/70 rounded-sm space-y-3"
                >
                  <div className="w-10 h-10 rounded-full bg-brand-sand/60 text-brand-gold-dark flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h4 className="font-serif text-lg font-medium text-brand-charcoal">
                    {pillar.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-brand-charcoal/75 leading-relaxed font-light">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-8 bg-brand-charcoal text-brand-ivory rounded-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-light font-semibold block">
                REGISTERED INDIAN ENTITY
              </span>
              <h4 className="font-serif text-xl sm:text-2xl text-brand-ivory font-medium">
                {company.legalName}
              </h4>
            </div>
            <div className="text-right md:text-right">
              <span className="text-[10px] uppercase tracking-widest text-brand-ivory/60 block">
                GSTIN NUMBER
              </span>
              <span className="font-mono text-sm font-semibold text-brand-gold-light">
                {company.gstin}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-brand-ivory/80 pt-2">
            <div>
              <p className="font-semibold text-brand-gold-light uppercase tracking-wider text-[10px] mb-1">
                Principal Business Address
              </p>
              <p>{company.principalAddress.full}</p>
            </div>
            <div>
              <p className="font-semibold text-brand-ivory/50 uppercase tracking-wider text-[10px] mb-1">
                Additional Business Address
              </p>
              <p>{company.additionalAddress.full}</p>
            </div>
          </div>
        </div>
      </div>

      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <span className="text-[10px] uppercase tracking-[0.3em] font-semibold text-brand-gold-dark block mb-3">
          Enquiry
        </span>
        <h2 className="font-serif text-3xl sm:text-4xl text-brand-charcoal font-normal">
          Have a question for us?
        </h2>
        <p className="text-sm text-brand-charcoal/70 leading-relaxed font-light mt-4">
          Ask about fabric swatches, custom tailoring, bulk orders or a private showroom visit. Our team in Noida will reply directly.
        </p>
        <div className="pt-8">
          <button
            type="button"
            onClick={() => openEnquiry({ item: "About Us Enquiry", type: "General" })}
            className="px-8 py-3.5 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm hover:bg-brand-gold-dark transition-colors shadow-sm"
          >
            Send an Enquiry
          </button>
        </div>
      </section>
    </div>
  );
}
