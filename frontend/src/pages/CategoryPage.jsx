import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { PageMeta } from "../components/shared/PageMeta";
import { ProductCard } from "../components/shared/ProductCard";
import { fetchCategories, fetchProducts } from "../lib/catalogApi";

export default function CategoryPage() {
  const { category: slug } = useParams();
  const [activeSub, setActiveSub] = useState("all");
  const [categories, setCategories] = useState(null);
  const [categoryProducts, setCategoryProducts] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setCategories(null);
    setCategoryProducts(null);
    setError("");
    setActiveSub("all");
    Promise.all([fetchCategories(), fetchProducts({ category: slug })])
      .then(([categoryList, productList]) => {
        if (cancelled) return;
        setCategories(categoryList);
        setCategoryProducts(productList);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (error) {
    return (
      <div className="pt-32 pb-24 min-h-screen bg-brand-ivory text-center px-6">
        <h1 className="font-serif text-3xl text-brand-charcoal">We could not load this category</h1>
        <p className="mt-4 text-sm text-brand-charcoal/70" role="alert">{error}</p>
      </div>
    );
  }

  if (categories === null || categoryProducts === null) {
    return (
      <div className="pt-32 pb-24 min-h-screen bg-brand-ivory" aria-busy="true" aria-label="Loading category">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[4/5] bg-brand-cream animate-pulse rounded-sm" />
          ))}
        </div>
      </div>
    );
  }

  const category = categories.find((item) => item.slug === slug) || {
    name: slug ? slug.replace(/-/g, " ").toUpperCase() : "Clothing",
    description: "Explore traditional Indian silhouettes crafted from luxury natural textiles.",
    subcategories: [],
  };

  // Only offer subcategories that have pieces, so every filter button shows products.
  const subcategories = (category.subcategories || []).filter((sub) =>
    categoryProducts.some((product) => product.subcategory === sub),
  );
  const visible =
    activeSub === "all"
      ? categoryProducts
      : categoryProducts.filter((product) => product.subcategory === activeSub);

  return (
    <div className="pt-28 pb-24 bg-brand-ivory min-h-screen">
      <PageMeta
        title={`${category.name} — Traditional Wear`}
        description={category.description}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            to="/clothing"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-medium text-brand-muted hover:text-brand-charcoal transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All Silhouettes</span>
          </Link>
        </div>

        <div className="bg-brand-cream/80 border border-brand-sand p-8 md:p-12 rounded-sm mb-12 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="max-w-xl">
            <span className="text-xs uppercase tracking-[0.25em] font-semibold text-brand-gold-dark block mb-2">
              CATEGORY EDIT
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-brand-charcoal font-normal">
              {category.name}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-brand-charcoal/75 leading-relaxed font-light">
              {category.description}
            </p>
          </div>
          {category.image && (
            <div className="w-full md:w-56 aspect-[3/4] sm:aspect-[4/5] rounded-sm overflow-hidden shadow-md shrink-0 bg-brand-cream">
              <img
                src={category.image}
                alt={category.name}
                className="w-full h-full object-cover object-top"
              />
            </div>
          )}
        </div>

        {subcategories.length > 0 && (
          <div className="flex items-center gap-3 mb-10 pb-4 border-b border-brand-sand overflow-x-auto">
            <span className="text-xs uppercase tracking-wider text-brand-muted shrink-0 flex items-center gap-1.5">
              <Funnel className="w-3.5 h-3.5" />
              <span>Subcategories:</span>
            </span>
            <button
              onClick={() => setActiveSub("all")}
              className={`px-4 py-1.5 text-xs uppercase tracking-wider rounded-full transition-colors shrink-0 ${activeSub === "all" ? "bg-brand-charcoal text-brand-ivory" : "bg-brand-cream hover:bg-brand-sand text-brand-charcoal"}`}
            >
              {`All ${category.name}`}
            </button>
            {subcategories.map((sub) => (
              <button
                key={sub}
                onClick={() => setActiveSub(sub)}
                className={`px-4 py-1.5 text-xs uppercase tracking-wider rounded-full transition-colors shrink-0 ${activeSub === sub ? "bg-brand-charcoal text-brand-ivory" : "bg-brand-cream hover:bg-brand-sand text-brand-charcoal"}`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {visible.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {visible.length === 0 && (
          <div className="text-center py-20 bg-brand-cream/30 rounded-sm border border-dashed border-brand-sand">
            <p className="font-serif text-xl text-brand-charcoal">
              No pieces currently listed in this edit.
            </p>
            <p className="text-xs text-brand-muted mt-2">
              Check back soon for new season arrivals or explore other silhouettes.
            </p>
            <div className="mt-6">
              <Link
                to="/clothing"
                className="px-6 py-2.5 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-widest rounded-sm hover:bg-brand-gold-dark transition-colors inline-block"
              >
                Explore Other Categories
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
