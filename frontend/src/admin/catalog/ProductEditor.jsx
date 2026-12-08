import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Trash2 } from "lucide-react";
import { adminRequest } from "../api";
import { AlertBox, authInputClass, authLabelClass } from "../AuthShell";
import { AuthedImage } from "../looks/AuthedImage";
import { formatBytes, IMAGE_ACCEPT, IMAGE_FORMATS_LABEL, IMAGE_MAX_LABEL, tagImageFiles, uploadWithProgress } from "../looks/lookApi";
const PRODUCT_IMAGES = "/api/admin/catalog/images";

const FLAGS = [
  ["isFeatured", "Featured"],
  ["isNewArrival", "New arrival"],
  ["isBestSeller", "Best seller"],
  ["isFallInLove", "Fall in love"],
];

function toForm(product) {
  return {
    name: product.name,
    slug: product.slug,
    subcategory: product.subcategory || "",
    categoryId: product.categoryId || "",
    collectionId: product.collectionId || "",
    fabricId: product.fabricId || "",
    lookId: product.lookId || "",
    status: product.dbStatus,
    displayOrder: product.displayOrder,
    description: product.description || "",
    story: product.story || "",
    fabricDescription: product.fabricDescription || "",
    careInstructions: product.careInstructions || "",
    details: (product.details || []).join("\n"),
    isFeatured: product.featured,
    isNewArrival: product.newArrival,
    isBestSeller: product.bestSeller,
    isFallInLove: product.fallInLove,
  };
}

export default function ProductEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [form, setForm] = useState(null);
  const [categories, setCategories] = useState([]);
  const [collections, setCollections] = useState([]);
  const [fabrics, setFabrics] = useState([]);
  const [looks, setLooks] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState([]);
  const [progress, setProgress] = useState(null);

  const load = useCallback(async () => {
    try {
      const [p, c, col, f, l] = await Promise.all([
        adminRequest(`/api/admin/catalog/products/${id}`),
        adminRequest("/api/admin/catalog/categories"),
        adminRequest("/api/admin/catalog/collections"),
        adminRequest("/api/admin/catalog/fabrics"),
        adminRequest("/api/admin/looks"),
      ]);
      setProduct(p.product);
      setForm(toForm(p.product));
      setCategories(c.categories);
      setCollections(col.collections);
      setFabrics(f.fabrics);
      setLooks(l.looks);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Revoke preview URLs when the selection changes or the page closes.
  useEffect(() => () => files.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl)), [files]);

  async function run(task, successMessage) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
      if (successMessage) setNotice(successMessage);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    const body = {
      ...form,
      categoryId: form.categoryId || null,
      collectionId: form.collectionId || null,
      fabricId: form.fabricId || null,
      lookId: form.lookId || null,
      displayOrder: Number(form.displayOrder) || 0,
      details: form.details.split("\n").map((line) => line.trim()).filter(Boolean),
    };
    run(() => adminRequest(`/api/admin/catalog/products/${id}`, { method: "PATCH", body }), "Product saved.");
  }

  function deleteProduct() {
    if (!window.confirm(`Delete ${product.name} and all of its images? This cannot be undone.`)) return;
    setBusy(true);
    adminRequest(`/api/admin/catalog/products/${id}`, { method: "DELETE" })
      .then(() => navigate("/admin/products", { replace: true }))
      .catch((err) => setError(err.message))
      .finally(() => setBusy(false));
  }

  function chooseFiles(event) {
    setFiles(tagImageFiles(Array.from(event.target.files || [])));
    setNotice("");
    setError("");
  }

  function removeFile(index) {
    setFiles((current) => {
      const item = current[index];
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return current.filter((_, i) => i !== index);
    });
  }

  // Only files that passed the client-side rules are sent. Rejected files stay listed with their reason.
  async function uploadSelected() {
    const valid = files.filter((item) => !item.error);
    if (valid.length === 0) return;
    setBusy(true);
    setError("");
    setNotice("");
    setProgress(0);
    try {
      const body = new FormData();
      valid.forEach((item) => body.append("images", item.file, item.file.name));
      const data = await uploadWithProgress(`/api/admin/catalog/products/${id}/images`, body, { onProgress: setProgress });
      valid.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      setFiles((current) => current.filter((item) => item.error));
      setNotice(`${data.images.length} image(s) saved.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  function moveImage(index, direction) {
    const target = index + direction;
    const ids = product.images.map((image) => image.id);
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    run(() => adminRequest(`/api/admin/catalog/products/${id}/images/order`, { method: "PUT", body: { imageIds: ids } }), "Image order saved.");
  }

  function setCover(imageId) {
    run(() => adminRequest(`/api/admin/catalog/images/${imageId}/cover`, { method: "POST" }), "Cover image updated.");
  }

  function deleteImage(imageId) {
    if (!window.confirm("Delete this image?")) return;
    run(() => adminRequest(`/api/admin/catalog/images/${imageId}`, { method: "DELETE" }), "Image deleted.");
  }

  if (error && !product) {
    return (
      <div className="max-w-3xl">
        <Link to="/admin/products" className="text-xs uppercase tracking-[0.2em] text-brand-charcoal"><ArrowLeft className="inline w-3.5 h-3.5" /> Back to Products</Link>
        <div className="mt-6"><AlertBox>{error}</AlertBox></div>
      </div>
    );
  }
  if (!product || !form) return <p className="text-sm text-brand-charcoal/60">Loading product…</p>;

  const isActive = product.dbStatus === "ACTIVE";

  return (
    <div className="max-w-6xl space-y-10">
      <div>
        <Link to="/admin/products" className="text-xs uppercase tracking-[0.2em] text-brand-charcoal hover:text-brand-gold-dark"><ArrowLeft className="inline w-3.5 h-3.5" /> All Products</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">{product.categoryName || "No category"}</span>
            <h1 className="font-serif text-3xl text-brand-charcoal mt-1">{product.name}</h1>
            <p className="text-xs text-brand-charcoal/60 mt-1">{product.images.length} image(s) · {isActive ? "Active (visible on the website)" : "Draft (hidden from the website)"}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {isActive && product.lookSlug === null && (
              <a href={`/clothing/${product.category}/${product.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 border border-brand-sand text-xs uppercase tracking-[0.15em] font-semibold rounded-sm hover:bg-brand-cream">
                View on site <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => adminRequest(`/api/admin/catalog/products/${id}`, { method: "PATCH", body: { status: isActive ? "DRAFT" : "ACTIVE" } }), isActive ? "Product unpublished. It is hidden from the website." : "Product published. It is now visible on the website.")}
              className={isActive ? "px-4 py-2.5 border border-brand-charcoal text-xs uppercase tracking-[0.15em] font-semibold rounded-sm disabled:opacity-50" : "px-4 py-2.5 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.15em] font-semibold rounded-sm disabled:opacity-50"}
            >
              {isActive ? "Unpublish" : "Publish"}
            </button>
          </div>
        </div>
      </div>

      {error && <AlertBox>{error}</AlertBox>}
      {notice && <AlertBox tone="success">{notice}</AlertBox>}

      <form onSubmit={save} className="bg-white border border-brand-sand rounded-sm p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label htmlFor="p-name" className={authLabelClass}>Name</label>
          <input id="p-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={authInputClass} maxLength={150} required />
        </div>
        <div>
          <label htmlFor="p-slug" className={authLabelClass}>Web address (slug)</label>
          <input id="p-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className={authInputClass} maxLength={120} />
        </div>
        <div>
          <label htmlFor="p-category" className={authLabelClass}>Category</label>
          <select id="p-category" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value, subcategory: "" })} className={authInputClass}>
            <option value="">No category</option>
            {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="p-subcategory" className={authLabelClass}>Subcategory</label>
          <select id="p-subcategory" value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} className={authInputClass}>
            <option value="">None</option>
            {(categories.find((item) => item.id === form.categoryId)?.subcategories || []).map((sub) => <option key={sub} value={sub}>{sub}</option>)}
            {form.subcategory && !(categories.find((item) => item.id === form.categoryId)?.subcategories || []).includes(form.subcategory) && (
              <option value={form.subcategory}>{form.subcategory}</option>
            )}
          </select>
        </div>
        <div>
          <label htmlFor="p-collection" className={authLabelClass}>Collection</label>
          <select id="p-collection" value={form.collectionId} onChange={(e) => setForm({ ...form, collectionId: e.target.value })} className={authInputClass}>
            <option value="">No collection</option>
            {collections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="p-fabric" className={authLabelClass}>Fabric</label>
          <select id="p-fabric" value={form.fabricId} onChange={(e) => setForm({ ...form, fabricId: e.target.value })} className={authInputClass}>
            <option value="">No fabric</option>
            {fabrics.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="p-look" className={authLabelClass}>Linked Look (optional)</label>
          <select id="p-look" value={form.lookId} onChange={(e) => setForm({ ...form, lookId: e.target.value })} className={authInputClass}>
            <option value="">No linked Look</option>
            {looks.map((look) => <option key={look.id} value={look.id}>Look {look.lookNumber}: {look.title}</option>)}
          </select>
          <p className="text-[11px] text-brand-charcoal/60 mt-1">If set, this product opens the Look's page instead of its own page.</p>
        </div>
        <div>
          <label htmlFor="p-status" className={authLabelClass}>Status</label>
          <select id="p-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={authInputClass}>
            <option value="DRAFT">Draft (hidden from the website)</option>
            <option value="ACTIVE">Active (shown on the website)</option>
          </select>
        </div>
        <div>
          <label htmlFor="p-order" className={authLabelClass}>Display order</label>
          <input id="p-order" type="number" min="0" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} className={authInputClass} />
        </div>
        <div className="md:col-span-2 flex flex-wrap gap-6">
          {FLAGS.map(([key, label]) => (
            <label key={key} className="flex items-center gap-3 text-sm text-brand-charcoal">
              <input type="checkbox" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />
              {label}
            </label>
          ))}
        </div>
        <div className="md:col-span-2">
          <label htmlFor="p-description" className={authLabelClass}>Description</label>
          <textarea id="p-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={authInputClass} maxLength={3000} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="p-story" className={authLabelClass}>Story</label>
          <textarea id="p-story" rows={3} value={form.story} onChange={(e) => setForm({ ...form, story: e.target.value })} className={authInputClass} maxLength={3000} />
        </div>
        <div>
          <label htmlFor="p-fabric-desc" className={authLabelClass}>Fabric description</label>
          <textarea id="p-fabric-desc" rows={3} value={form.fabricDescription} onChange={(e) => setForm({ ...form, fabricDescription: e.target.value })} className={authInputClass} maxLength={1000} />
        </div>
        <div>
          <label htmlFor="p-details" className={authLabelClass}>Craftsmanship highlights (one per line)</label>
          <textarea id="p-details" rows={3} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} className={authInputClass} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="p-care" className={authLabelClass}>Care instructions</label>
          <textarea id="p-care" rows={2} value={form.careInstructions} onChange={(e) => setForm({ ...form, careInstructions: e.target.value })} className={authInputClass} maxLength={1000} />
        </div>
        <div className="md:col-span-2 flex justify-between items-center gap-4">
          <button type="button" onClick={deleteProduct} disabled={busy} className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.15em] font-semibold text-red-800 hover:underline disabled:opacity-50">
            <Trash2 className="w-3.5 h-3.5" /> Delete this product
          </button>
          <button type="submit" disabled={busy} className="px-6 py-3 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm disabled:opacity-60">Save details</button>
        </div>
      </form>

      <section className="bg-white border border-brand-sand rounded-sm p-6 space-y-4">
        <h2 className="font-serif text-xl text-brand-charcoal">Upload images</h2>
        <p className="text-xs text-brand-charcoal/60">
          <strong>Supported formats:</strong> {IMAGE_FORMATS_LABEL}. <strong>Maximum file size:</strong> {IMAGE_MAX_LABEL} per image. <strong>Image dimensions:</strong> no minimum. Up to 30 images at a time. Each image is checked separately; files that fail are listed with the reason.
        </p>
        <input type="file" multiple accept={IMAGE_ACCEPT} onChange={chooseFiles} disabled={busy} className="text-sm" aria-label="Choose images for this product" />
        {files.length > 0 && (
          <>
            <ul className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {files.map((item, index) => (
                <li key={`${item.file.name}-${index}`} className="text-[10px] text-brand-charcoal/70">
                  {item.previewUrl ? (
                    <img src={item.previewUrl} alt="" className="w-full aspect-[4/5] object-cover rounded-sm border border-brand-sand" />
                  ) : (
                    <div className="w-full aspect-[4/5] rounded-sm border border-red-200 bg-red-50 flex items-center justify-center p-2 text-center text-red-800">{item.error}</div>
                  )}
                  <span className="block truncate mt-1">{item.file.name}</span>
                  <span>{formatBytes(item.file.size)}</span>
                  {item.error && (
                    <button type="button" onClick={() => removeFile(index)} disabled={busy} className="block mt-1 text-red-800 underline">Remove</button>
                  )}
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-4">
              <button type="button" onClick={uploadSelected} disabled={busy || files.every((item) => item.error)} className="px-6 py-3 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm disabled:opacity-60">
                Upload {files.filter((item) => !item.error).length} image{files.filter((item) => !item.error).length === 1 ? "" : "s"}
              </button>
              {progress !== null && (
                <div className="flex-1 max-w-sm" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-2 bg-brand-cream rounded-full overflow-hidden">
                    <div className="h-full bg-brand-gold-dark transition-all" style={{ width: `${progress}%` }} />
                  </div>
                  <span className="text-[11px] text-brand-charcoal/60">{progress < 100 ? `Uploading ${progress}%` : "Processing and saving…"}</span>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <h2 className="font-serif text-xl text-brand-charcoal">Images</h2>
          <span className="text-xs text-brand-charcoal/60">The cover appears first on the website.</span>
        </div>
        {product.images.length === 0 && (
          <p className="bg-white border border-dashed border-brand-sand rounded-sm p-10 text-center text-sm text-brand-charcoal/60">No images yet.</p>
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {product.images.map((image, index) => (
            <figure key={image.id} className="bg-white border border-brand-sand rounded-sm p-3 space-y-3">
              <div className="relative">
                <AuthedImage imageId={image.id} basePath={PRODUCT_IMAGES} alt={image.altText || `${product.name} image ${index + 1}`} className="w-full aspect-[4/5] object-cover rounded-sm" />
                {image.isCoverImage && <span className="absolute top-2 left-2 bg-brand-dark/80 text-brand-ivory text-[9px] uppercase tracking-[0.2em] px-2 py-1 rounded-sm">Cover</span>}
              </div>
              <figcaption className="text-[11px] text-brand-charcoal/60">{image.width} × {image.height} · {formatBytes(image.fileSize)}</figcaption>
              <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-wider">
                {!image.isCoverImage && <button type="button" disabled={busy} onClick={() => setCover(image.id)} className="px-2 py-1 border border-brand-sand rounded-sm hover:bg-brand-cream">Set cover</button>}
                <button type="button" disabled={busy || index === 0} onClick={() => moveImage(index, -1)} className="px-2 py-1 border border-brand-sand rounded-sm disabled:opacity-30" aria-label="Move image earlier"><ArrowUp className="inline w-3 h-3" /></button>
                <button type="button" disabled={busy || index === product.images.length - 1} onClick={() => moveImage(index, 1)} className="px-2 py-1 border border-brand-sand rounded-sm disabled:opacity-30" aria-label="Move image later"><ArrowDown className="inline w-3 h-3" /></button>
                <button type="button" disabled={busy} onClick={() => deleteImage(image.id)} className="px-2 py-1 border border-red-200 text-red-800 rounded-sm hover:bg-red-50">Delete</button>
              </div>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
