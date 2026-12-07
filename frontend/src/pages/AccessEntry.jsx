import { Link } from "react-router-dom";
import { Feather, ShieldCheck } from "lucide-react";
import { PageMeta } from "../components/shared/PageMeta";

export default function AccessEntry() {
  return (
    <div className="min-h-screen bg-brand-ivory flex items-center justify-center px-4 py-16">
      <PageMeta
        title="Welcome | Shubham Fabrics"
        description="Choose how you would like to enter the Shubham Fabrics website."
      />
      <div className="w-full max-w-3xl text-center">
        <span className="text-[10px] uppercase tracking-[0.3em] font-semibold text-brand-gold-dark block mb-3">
          Shubham Fabrics India Pvt. Ltd.
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl text-brand-charcoal font-normal">Welcome</h1>
        <p className="text-sm text-brand-charcoal/70 mt-3 font-light">Please choose how you would like to continue.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
          <Link
            to="/"
            className="group p-8 bg-brand-cream border border-brand-sand rounded-sm text-left shadow-sm hover:border-brand-gold transition-colors"
          >
            <Feather className="w-6 h-6 text-brand-gold-dark" />
            <h2 className="font-serif text-2xl text-brand-charcoal mt-4">Customer</h2>
            <p className="text-sm text-brand-charcoal/70 mt-2 font-light">
              Browse our fabrics, clothing and collections. No sign-in needed.
            </p>
            <span className="inline-block mt-6 text-xs uppercase tracking-[0.2em] font-semibold text-brand-charcoal group-hover:text-brand-gold-dark">
              Continue to website →
            </span>
          </Link>

          <Link
            to="/admin/login"
            className="group p-8 bg-brand-charcoal text-brand-ivory border border-brand-charcoal rounded-sm text-left shadow-sm hover:bg-brand-dark transition-colors"
          >
            <ShieldCheck className="w-6 h-6 text-brand-gold-light" />
            <h2 className="font-serif text-2xl mt-4">Administrator</h2>
            <p className="text-sm text-brand-ivory/70 mt-2 font-light">
              Manage products, sales, festival campaigns and website content.
            </p>
            <span className="inline-block mt-6 text-xs uppercase tracking-[0.2em] font-semibold text-brand-gold-light">
              Sign in →
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
