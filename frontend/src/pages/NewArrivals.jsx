import { useState } from "react";
import { products } from "../data/products";
import { PageMeta } from "../components/shared/PageMeta";
import { SectionHeader } from "../components/shared/SectionHeader";
import { ProductCard } from "../components/shared/ProductCard";

export default function NewArrivals() {
  const [activeFabric, setActiveFabric] = useState("all");
  const newArrivals = products.filter((product) => product.newArrival);
  const fabrics = ["all", ...new Set(newArrivals.map((product) => product.fabric))];
  const visible =
    activeFabric === "all"
      ? newArrivals
      : newArrivals.filter((product) => product.fabric === activeFabric);

  return (
    <div className="pt-28 pb-24 bg-brand-ivory min-h-screen">
      <PageMeta
        title="New Arrivals — Latest Traditional Edits"
        description="Explore the newest festive ensembles, handcrafted silk suit sets, pure cotton kurtis, and georgette dupattas from Shubham Fabrics."
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeader
          subtitle="SEASONAL CURATION"
          title="New Arrivals"
          description="A celebration of fresh textures, seasonal color stories, and thoughtfully reimagined Indian silhouettes."
          alignment="center"
        />

        <div className="flex flex-wrap items-center justify-center gap-2 mb-12">
          {fabrics.map((fabric) => (
            <button
              key={fabric}
              onClick={() => setActiveFabric(fabric)}
              className={`px-4 py-2 text-xs uppercase tracking-[0.18em] rounded-full transition-all duration-300 font-medium ${activeFabric === fabric ? "bg-brand-charcoal text-brand-ivory shadow-sm" : "bg-brand-cream hover:bg-brand-sand/70 text-brand-charcoal border border-brand-sand"}`}
            >
              {fabric === "all" ? "All Textiles" : fabric}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {visible.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {visible.length === 0 && (
          <div className="text-center py-16 text-brand-muted">
            <p className="font-serif text-lg">No pieces found in this category.</p>
          </div>
        )}
      </div>
    </div>
  );
}
