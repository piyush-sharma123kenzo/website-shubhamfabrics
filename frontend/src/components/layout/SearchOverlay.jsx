import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search, Sparkles, Tag, X } from "lucide-react";
import { useEnquiry } from "../../context/EnquiryContext";
import { fabrics, products } from "../../data/products";
import { categories } from "../clothing/categories";

export default function SearchOverlay() {
  const { isSearchOpen, closeSearch } = useEnquiry();
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery("");
    }
  }, [isSearchOpen]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && isSearchOpen) {
        closeSearch();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSearchOpen, closeSearch]);

  if (!isSearchOpen) return null;

  const normalized = query.toLowerCase().trim();

  const productResults = normalized
    ? products.filter(
        (product) =>
          product.name.toLowerCase().includes(normalized) ||
          product.categoryName.toLowerCase().includes(normalized) ||
          product.fabric.toLowerCase().includes(normalized) ||
          product.collection.toLowerCase().includes(normalized),
      )
    : [];

  const fabricResults = normalized
    ? fabrics.filter(
        (fabric) =>
          fabric.name.toLowerCase().includes(normalized) ||
          fabric.tagline.toLowerCase().includes(normalized) ||
          fabric.description.toLowerCase().includes(normalized),
      )
    : [];

  const categoryResults = normalized
    ? categories.filter(
        (category) =>
          category.name.toLowerCase().includes(normalized) ||
          category.description.toLowerCase().includes(normalized),
      )
    : [];

  const totalResults =
    productResults.length + fabricResults.length + categoryResults.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-4 bg-brand-dark/80 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-2xl bg-brand-ivory rounded-sm shadow-2xl border border-brand-sand overflow-hidden flex flex-col max-h-[80vh] animate-scale-in"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="p-4 sm:p-6 border-b border-brand-sand flex items-center gap-3 bg-white">
          <Search className="w-5 h-5 text-brand-gold-dark shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full text-base sm:text-lg bg-transparent border-none focus:outline-none text-brand-charcoal placeholder:text-brand-muted/70"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="text-xs uppercase tracking-wider text-brand-muted hover:text-brand-charcoal"
            >
              Clear
            </button>
          )}
          <button
            onClick={closeSearch}
            className="p-1 text-brand-charcoal hover:text-brand-gold-dark rounded-full"
            aria-label="Close search"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {normalized && (
          <div className="overflow-y-auto p-4 sm:p-6 flex-grow space-y-6">
            {query && totalResults === 0 && (
              <div className="py-12 text-center text-brand-muted">
                <p className="font-serif text-lg text-brand-charcoal">
                  No direct matches found for "{query}"
                </p>
                <p className="text-xs mt-1">
                  Try searching for generic fabrics like 'Silk', 'Cotton' or
                  categories like 'Dresses'.
                </p>
              </div>
            )}

            {productResults.length > 0 && (
              <div>
                <p className="text-xs uppercase tracking-[0.2em] font-semibold text-brand-gold-dark mb-3 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Clothing Pieces ({productResults.length})</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {productResults.map((product) => (
                    <Link
                      key={product.id}
                      to={`/clothing/${product.category}/${product.slug}`}
                      onClick={closeSearch}
                      className="flex items-center gap-3 p-2.5 bg-brand-cream/50 hover:bg-brand-cream rounded-sm border border-brand-sand/60 transition-colors group"
                    >
                      {product.images[0] && (
                        <img
                          src={product.images[0]}
                          alt={product.name}
                          className="w-12 h-14 object-cover rounded-sm shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-grow">
                        <h4 className="font-serif text-sm font-medium text-brand-charcoal group-hover:text-brand-gold-dark truncate">
                          {product.name}
                        </h4>
                        <p className="text-[11px] text-brand-muted tracking-wide">
                          {product.fabric} • {product.collection}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-brand-gold shrink-0 opacity-0 group-hover:opacity-100 transform group-hover:translate-x-1 transition-all" />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {fabricResults.length > 0 && (
              <div>
                <p className="text-xs uppercase tracking-[0.2em] font-semibold text-brand-gold-dark mb-3 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  <span>Fabrics & Textiles ({fabricResults.length})</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {fabricResults.map((fabric) => (
                    <Link
                      key={fabric.id}
                      to={`/fabrics/${fabric.slug}`}
                      onClick={closeSearch}
                      className="flex items-center gap-3 p-2.5 bg-brand-cream/50 hover:bg-brand-cream rounded-sm border border-brand-sand/60 transition-colors group"
                    >
                      {fabric.textureImage && (
                        <img
                          src={fabric.textureImage}
                          alt={fabric.name}
                          className="w-12 h-12 object-cover rounded-sm shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-grow">
                        <h4 className="font-serif text-sm font-medium text-brand-charcoal group-hover:text-brand-gold-dark">
                          {fabric.name}
                        </h4>
                        <p className="text-[11px] text-brand-muted italic truncate">
                          {fabric.tagline}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-brand-gold shrink-0 opacity-0 group-hover:opacity-100 transform group-hover:translate-x-1 transition-all" />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {categoryResults.length > 0 && (
              <div>
                <p className="text-xs uppercase tracking-[0.2em] font-semibold text-brand-gold-dark mb-3">
                  Categories ({categoryResults.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {categoryResults.map((category) => (
                    <Link
                      key={category.id}
                      to={`/clothing/${category.slug}`}
                      onClick={closeSearch}
                      className="px-4 py-2 bg-brand-sand/40 hover:bg-brand-sand text-brand-charcoal text-xs font-serif rounded-sm flex items-center gap-2 border border-brand-sand"
                    >
                      <span>{category.name}</span>
                      <ArrowRight className="w-3 h-3 text-brand-gold" />
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
