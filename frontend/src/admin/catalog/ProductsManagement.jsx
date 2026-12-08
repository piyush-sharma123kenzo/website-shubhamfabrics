import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { adminRequest } from "../api";
import { AlertBox, authInputClass, authLabelClass } from "../AuthShell";
import { AuthedImage } from "../looks/AuthedImage";

const PRODUCT_IMAGES = "/api/admin/catalog/images";

export default function ProductsManagement() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [products, setProducts] = useState(null);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [s, p] = await Promise.all([adminRequest("/api/admin/catalog/summary"), adminRequest("/api/admin/catalog/products")]);
      setSummary(s.summary);
      setProducts(p.products);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createProduct(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await adminRequest("/api/admin/catalog/products", { method: "POST", body: { name: newName } });
      navigate(`/admin/products/${data.product.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="max-w-6xl space-y-10">
      <div>
        <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">Catalogue</span>
        <h1 className="font-serif text-3xl text-brand-charcoal mt-1">Product Management</h1>
        <p className="text-sm text-brand-charcoal/70 mt-2 font-light">
          Products are shown on the website once they are set to Active. Draft products stay hidden.
        </p>
      </div>

      {error && <AlertBox>{error}</AlertBox>}

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            ["Products", summary.products],
            ["Active", summary.activeProducts],
            ["Draft", summary.draftProducts],
            ["Categories", summary.categories],
          ].map(([label, value]) => (
            <div key={label} className="bg-white border border-brand-sand rounded-sm p-4">
              <p className="text-[10px] uppercase tracking-[0.2em] text-brand-charcoal/60">{label}</p>
              <p className="font-serif text-3xl text-brand-charcoal mt-2">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white border border-brand-sand rounded-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-brand-cream text-[10px] uppercase tracking-[0.18em] text-brand-charcoal/70">
            <tr>
              <th className="px-4 py-3 font-semibold">Cover</th>
              <th className="px-4 py-3 font-semibold">Product</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Collection</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Images</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products?.map((product) => (
              <tr key={product.id} className="border-t border-brand-sand/70">
                <td className="px-4 py-3">
                  {product.coverImage ? (
                    <AuthedImage imageId={product.coverImage.id} basePath={PRODUCT_IMAGES} alt="" className="w-12 h-14 object-cover rounded-sm" />
                  ) : (
                    <div className="w-12 h-14 rounded-sm bg-brand-cream border border-dashed border-brand-sand" aria-label="No image" />
                  )}
                </td>
                <td className="px-4 py-3 font-serif text-sm text-brand-charcoal">{product.name}</td>
                <td className="px-4 py-3">{product.categoryName || "—"}</td>
                <td className="px-4 py-3">{product.collection || "—"}</td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-2 py-0.5 rounded-sm text-[10px] uppercase tracking-wider ${product.dbStatus === "ACTIVE" ? "bg-emerald-100 text-emerald-900" : "bg-brand-cream text-brand-charcoal/70"}`}>
                    {product.dbStatus === "ACTIVE" ? "Active" : "Draft"}
                  </span>
                </td>
                <td className="px-4 py-3">{product.images.length}</td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/admin/products/${product.id}`} className="text-xs uppercase tracking-[0.15em] font-semibold text-brand-charcoal hover:text-brand-gold-dark">Manage</Link>
                </td>
              </tr>
            ))}
            {products && products.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-brand-charcoal/60">No products yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={createProduct} className="bg-white border border-brand-sand rounded-sm p-6 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-end">
        <div>
          <label htmlFor="new-product-name" className={authLabelClass}>New product name</label>
          <input id="new-product-name" value={newName} onChange={(e) => setNewName(e.target.value)} className={authInputClass} maxLength={150} required />
        </div>
        <button type="submit" disabled={busy} className="px-6 py-3 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm disabled:opacity-60">
          Add Product
        </button>
      </form>
    </div>
  );
}
