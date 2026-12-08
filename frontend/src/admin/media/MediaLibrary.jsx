import { useCallback, useEffect, useState } from "react";
import { adminRequest } from "../api";
import { AlertBox, authInputClass, authLabelClass } from "../AuthShell";
import { formatBytes, uploadWithProgress } from "../looks/lookApi";
import { absoluteImageUrl } from "../../lib/looksApi";

const CATEGORIES = [
  ["GENERAL", "General"],
  ["BACKGROUND", "Website background"],
  ["PRODUCT", "Product"],
  ["COLLECTION", "Collection"],
  ["FESTIVAL", "Festival"],
  ["PROMOTIONAL", "Promotional"],
  ["GALLERY", "Gallery"],
];
const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);
const ACCEPT = "image/jpeg,image/png,image/webp";

export default function MediaLibrary() {
  const [summary, setSummary] = useState(null);
  const [items, setItems] = useState(null);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [showDeleted, setShowDeleted] = useState(false);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [uploadFields, setUploadFields] = useState({ category: "GENERAL", title: "", description: "", altText: "" });
  const [files, setFiles] = useState([]);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ pageSize: "60" });
    if (query.trim()) params.set("q", query.trim());
    if (category) params.set("category", category);
    if (showDeleted) params.set("deleted", "true");
    try {
      const [s, list] = await Promise.all([adminRequest("/api/admin/media/summary"), adminRequest(`/api/admin/media/assets?${params}`)]);
      setSummary(s.summary);
      setItems(list.items);
      setTotal(list.total);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [query, category, showDeleted]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  function chooseFiles(event) {
    setFiles(Array.from(event.target.files || []));
    setNotice("");
    setError("");
  }

  async function upload() {
    if (files.length === 0) return;
    setBusy(true);
    setError("");
    setNotice("");
    setProgress(0);
    try {
      const body = new FormData();
      files.forEach((file) => body.append("images", file, file.name));
      Object.entries(uploadFields).forEach(([key, value]) => body.append(key, value));
      const data = await uploadWithProgress("/api/admin/media/assets", body, { onProgress: setProgress });
      const saved = data.created.length;
      const duplicates = data.duplicates.length;
      setNotice(
        [saved ? `${saved} image(s) added to the Media Library.` : "", duplicates ? `${duplicates} already in the library, so not stored again.` : ""]
          .filter(Boolean)
          .join(" "),
      );
      setFiles([]);
      setUploadFields({ ...uploadFields, title: "", description: "", altText: "" });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  return (
    <div className="max-w-6xl space-y-10">
      <div>
        <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">Content</span>
        <h1 className="font-serif text-3xl text-brand-charcoal mt-1">Media Library</h1>
        <p className="text-sm text-brand-charcoal/70 mt-2 font-light">
          Images for banners, festivals, galleries and the website. JPG, PNG or WebP, up to 25 MB each. Files are stored in the database.
        </p>
      </div>

      {error && <AlertBox>{error}</AlertBox>}
      {notice && <AlertBox tone="success">{notice}</AlertBox>}

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            ["Images", summary.total],
            ["Deleted (recoverable)", summary.deleted],
            ["Backgrounds", summary.byCategory.BACKGROUND || 0],
            ["Festival", summary.byCategory.FESTIVAL || 0],
          ].map(([label, value]) => (
            <div key={label} className="bg-white border border-brand-sand rounded-sm p-4">
              <p className="text-[10px] uppercase tracking-[0.2em] text-brand-charcoal/60">{label}</p>
              <p className="font-serif text-3xl text-brand-charcoal mt-2">{value}</p>
            </div>
          ))}
        </div>
      )}

      <section className="bg-white border border-brand-sand rounded-sm p-6 space-y-5">
        <h2 className="font-serif text-xl text-brand-charcoal">Upload images</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label htmlFor="up-category" className={authLabelClass}>Category</label>
            <select id="up-category" value={uploadFields.category} onChange={(e) => setUploadFields({ ...uploadFields, category: e.target.value })} className={authInputClass}>
              {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="up-title" className={authLabelClass}>Title (optional)</label>
            <input id="up-title" value={uploadFields.title} onChange={(e) => setUploadFields({ ...uploadFields, title: e.target.value })} className={authInputClass} maxLength={200} />
          </div>
          <div>
            <label htmlFor="up-alt" className={authLabelClass}>Alt text (optional)</label>
            <input id="up-alt" value={uploadFields.altText} onChange={(e) => setUploadFields({ ...uploadFields, altText: e.target.value })} className={authInputClass} maxLength={300} />
          </div>
          <div>
            <label htmlFor="up-files" className={authLabelClass}>Images (up to 30)</label>
            <input id="up-files" type="file" multiple accept={ACCEPT} onChange={chooseFiles} disabled={busy} className="text-sm" />
          </div>
        </div>
        {files.length > 0 && (
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-xs text-brand-charcoal/70">{files.length} file(s): {files.map((f) => `${f.name} (${formatBytes(f.size)})`).join(", ")}</span>
            <button type="button" onClick={upload} disabled={busy} className="px-6 py-3 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm disabled:opacity-60">
              Upload
            </button>
            {progress !== null && <span className="text-[11px] text-brand-charcoal/60">{progress < 100 ? `Uploading ${progress}%` : "Processing and saving…"}</span>}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[220px]">
            <label htmlFor="media-search" className={authLabelClass}>Search by file name</label>
            <input id="media-search" value={query} onChange={(e) => setQuery(e.target.value)} className={authInputClass} placeholder="e.g. diwali" />
          </div>
          <div>
            <label htmlFor="media-category" className={authLabelClass}>Category</label>
            <select id="media-category" value={category} onChange={(e) => setCategory(e.target.value)} className={authInputClass}>
              <option value="">All categories</option>
              {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm text-brand-charcoal pb-3">
            <input type="checkbox" checked={showDeleted} onChange={(e) => setShowDeleted(e.target.checked)} />
            Show deleted
          </label>
        </div>
        <p className="text-xs text-brand-charcoal/60">{total} item(s)</p>

        {items === null && <p className="text-sm text-brand-charcoal/60">Loading…</p>}
        {items && items.length === 0 && (
          <p className="bg-white border border-dashed border-brand-sand rounded-sm p-10 text-center text-sm text-brand-charcoal/60">No images yet. Upload one above.</p>
        )}
        {items && items.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {items.map((item) => (
              <button key={item.id} type="button" onClick={() => setSelected(item)} className={`text-left bg-white border rounded-sm p-2 space-y-2 ${item.deletedAt ? "border-red-200 opacity-70" : "border-brand-sand"} ${selected?.id === item.id ? "ring-2 ring-brand-gold" : ""}`}>
                <img src={absoluteImageUrl(item.thumb)} alt={item.altText || item.imageName} loading="lazy" className="w-full aspect-square object-cover rounded-sm" />
                <span className="block truncate text-[11px] text-brand-charcoal">{item.title || item.imageName}</span>
                <span className="block text-[10px] uppercase tracking-wider text-brand-charcoal/50">{CATEGORY_LABEL[item.category]}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {selected && (
        <MediaDetail
          key={selected.id}
          item={selected}
          onClose={() => setSelected(null)}
          onChanged={async (updated) => {
            setSelected(updated);
            await load();
          }}
          onDeleted={async () => {
            setSelected(null);
            setNotice("Image deleted. It can be recovered by uploading the same file again.");
            await load();
          }}
          onError={setError}
          onNotice={setNotice}
        />
      )}
    </div>
  );
}

function MediaDetail({ item, onClose, onChanged, onDeleted, onError, onNotice }) {
  const [form, setForm] = useState({
    title: item.title || "",
    description: item.description || "",
    altText: item.altText || "",
    category: item.category,
  });
  const [uses, setUses] = useState(null);
  const [busy, setBusy] = useState(false);
  const fullUrl = absoluteImageUrl(item.full);

  useEffect(() => {
    adminRequest(`/api/admin/media/assets/${item.id}/usage`)
      .then((data) => setUses(data.uses))
      .catch(() => setUses([]));
  }, [item.id]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await adminRequest(`/api/admin/media/assets/${item.id}`, { method: "PATCH", body: form });
      onNotice("Image details saved.");
      await onChanged(data.asset);
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function replace(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append("image", file, file.name);
      const data = await uploadWithProgress(`/api/admin/media/assets/${item.id}/replace`, body, { method: "PUT" });
      onNotice("Image replaced. Everywhere it is used now shows the new picture.");
      await onChanged(data.asset);
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete ${item.imageName}? You can recover it later by uploading the same file again.`)) return;
    setBusy(true);
    try {
      await adminRequest(`/api/admin/media/assets/${item.id}`, { method: "DELETE" });
      await onDeleted();
    } catch (err) {
      onError(err.message);
      setBusy(false);
    }
  }

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(fullUrl);
      onNotice("Image address copied.");
    } catch {
      onError("Could not copy automatically. The address is shown below.");
    }
  }

  return (
    <aside className="bg-white border border-brand-sand rounded-sm p-6 grid grid-cols-1 md:grid-cols-2 gap-6" aria-label="Image details">
      <div className="space-y-3">
        <img src={fullUrl} alt={item.altText || item.imageName} className="w-full rounded-sm border border-brand-sand" />
        <p className="text-xs text-brand-charcoal/60">{item.width} × {item.height} · {formatBytes(item.fileSize)} · uploaded {new Date(item.createdAt).toLocaleDateString("en-IN")}</p>
        <p className="text-xs text-brand-charcoal/60 break-all">File name: {item.imageName}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={copyUrl} className="px-4 py-2.5 border border-brand-sand text-xs uppercase tracking-[0.15em] font-semibold rounded-sm hover:bg-brand-cream">Copy image address</button>
          <label className="px-4 py-2.5 border border-brand-sand text-xs uppercase tracking-[0.15em] font-semibold rounded-sm hover:bg-brand-cream cursor-pointer">
            Replace image
            <input type="file" accept={ACCEPT} className="sr-only" disabled={busy} onChange={replace} />
          </label>
        </div>
        <p className="text-[11px] text-brand-charcoal/60 break-all">{fullUrl}</p>
        {uses && uses.length > 0 && (
          <p className="text-xs text-brand-charcoal/70">Used in: {uses.map((u) => `${u.label} (${u.count})`).join(", ")}</p>
        )}
      </div>

      <form onSubmit={save} className="space-y-4">
        <div>
          <label htmlFor="md-title" className={authLabelClass}>Title</label>
          <input id="md-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={authInputClass} maxLength={200} />
        </div>
        <div>
          <label htmlFor="md-alt" className={authLabelClass}>Alt text (for screen readers and search)</label>
          <input id="md-alt" value={form.altText} onChange={(e) => setForm({ ...form, altText: e.target.value })} className={authInputClass} maxLength={300} />
        </div>
        <div>
          <label htmlFor="md-desc" className={authLabelClass}>Description</label>
          <textarea id="md-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={authInputClass} maxLength={2000} />
        </div>
        <div>
          <label htmlFor="md-cat" className={authLabelClass}>Category</label>
          <select id="md-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={authInputClass}>
            {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="flex justify-between items-center gap-4 pt-2">
          {!item.deletedAt ? (
            <button type="button" onClick={remove} disabled={busy} className="text-xs uppercase tracking-[0.15em] font-semibold text-red-800 hover:underline disabled:opacity-50">Delete image</button>
          ) : <span className="text-xs text-red-800">This image is deleted.</span>}
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="px-5 py-3 border border-brand-sand text-xs uppercase tracking-[0.2em] font-semibold rounded-sm">Close</button>
            <button type="submit" disabled={busy || Boolean(item.deletedAt)} className="px-5 py-3 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm disabled:opacity-60">Save</button>
          </div>
        </div>
      </form>
    </aside>
  );
}
