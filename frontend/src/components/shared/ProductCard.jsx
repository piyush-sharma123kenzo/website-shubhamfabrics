import { Link } from "react-router-dom";
import { useLookCover } from "../../lib/useLookCover";
import { absoluteImageUrl } from "../../lib/looksApi";

// Shows only the picture and the dress name. A card for a Look opens that Look's page,
// which displays every photograph of the Look.
export function ProductCard({ product, className = "" }) {
  const lookCover = useLookCover(product?.lookSlug);
  if (!product) return null;

  const to = product.lookSlug ? `/looks/${product.lookSlug}` : `/clothing/${product.category || "dresses"}/${product.slug}`;
  const imageSrc = product.lookSlug ? lookCover : product.coverImage ? absoluteImageUrl(product.coverImage.thumb) : "";

  return (
    <div className={`group flex flex-col bg-transparent ${className}`}>
      <Link to={to} className="relative block aspect-[3/4] sm:aspect-[4/5] overflow-hidden bg-brand-cream rounded-sm">
        {imageSrc && (
          <img
            src={imageSrc}
            alt={product.coverImage?.altText || product.name}
            loading="lazy"
            className="w-full h-full object-cover object-top transform group-hover:scale-105 transition-transform duration-700 ease-out"
          />
        )}
      </Link>
      <Link to={to} className="pt-4 group-hover:text-brand-gold-dark transition-colors">
        <h3 className="font-serif text-base sm:text-lg font-medium text-brand-charcoal leading-snug">{product.name}</h3>
      </Link>
    </div>
  );
}
