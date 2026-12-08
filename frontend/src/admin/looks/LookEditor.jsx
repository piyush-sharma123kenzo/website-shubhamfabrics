import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Trash2 } from "lucide-react";
import { adminRequest } from "../api";
import { AlertBox, authInputClass, authLabelClass } from "../AuthShell";
import { AuthedImage } from "./AuthedImage";
import { formatBytes, IMAGE_ACCEPT, IMAGE_FORMATS_LABEL, IMAGE_MAX_LABEL, tagImageFiles, uploadWithProgress } from "./lookApi";

export default function LookEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [look, setLook] = useState(null);
  const [form, setForm] = useState({ title: "", description: "", displayOrder: 0, isFeatured: false });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState([]);
  const [progress, setProgress] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await adminRequest(`/api/admin/looks/${id}`);
      setLook(data.look);
      setForm({
        title: data.look.title,
        description: data.look.description || "",
        displayOrder: data.look.displayOrder,
        isFeatured: data.look.isFeatured,
      });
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

  function saveDetails(event) {
    event.preventDefault();
    run(
      () => adminRequest(`/api/admin/looks/${id}`, { method: "PATCH", body: { ...form, displayOrder: Number(form.displayOrder) } }),
      "Look details saved.",
    );
  }

  function setPublished(isPublished) {
    run(
      () => adminRequest(`/api/admin/looks/${id}`, { method: "PATCH", body: { isPublished } }),
      isPublished ? "Look published. It is now visible on the website." : "Look unpublished. It is hidden from the website.",
    );
  }

  function deleteLook() {
    if (!window.confirm(`Delete Look ${look.lookNumber} and all ${look.images.length} of its images? This cannot be undone.`)) return;
    setBusy(true);
    adminRequest(`/api/admin/looks/${id}`, { method: "DELETE" })
      .then(() => navigate("/admin/looks", { replace: true }))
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

  // Only files that passed the rules above are sent. Rejected files stay listed with their reason, so they are never
  // silently dropped. If the upload fails, the selection is kept, so the same button can be used to retry.
  async function uploadSelected() {
    const valid = files.filter((item) => !item.error);
    if (valid.length === 0) return;
    setBusy(true);
    setError("");
    setNotice("");
    setProgress(0);
    try {
      const form = new FormData();
      valid.forEach((item) => form.append("images", item.file, item.file.name));
      const data = await uploadWithProgress(`/api/admin/looks/${id}/images`, form, { onProgress: setProgress });
      valid.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      setFiles((current) => current.filter((item) => item.error));
      setNotice(`${data.images.length} image(s) saved to Look ${look.lookNumber}.`);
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
    const ids = look.images.map((image) => image.id);
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    run(() => adminRequest(`/api/admin/looks/${id}/images/order`, { method: "PUT", body: { imageIds: ids } }), "Image order saved.");
  }

  function setCover(imageId) {
    run(() => adminRequest(`/api/admin/looks/images/${imageId}/cover`, { method: "POST" }), "Cover image updated.");
  }

  function deleteImage(imageId) {
    if (!window.confirm("Delete this image? The rest of the Look is kept.")) return;
    run(() => adminRequest(`/api/admin/looks/images/${imageId}`, { method: "DELETE" }), "Image deleted.");
  }

  async function replaceImage(imageId, event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const body = new FormData();
    body.append("image", file, file.name);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await uploadWithProgress(`/api/admin/looks/images/${imageId}/replace`, body, { method: "PUT" });
      setNotice("Image replaced. It keeps its position and cover status.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !look) {
    return (
      <div className="max-w-3xl">
        <Link to="/admin/looks" className="text-xs uppercase tracking-[0.2em] text-brand-charcoal"><ArrowLeft className="inline w-3.5 h-3.5" /> Back to Looks</Link>
        <div className="mt-6"><AlertBox>{error}</AlertBox></div>
      </div>
    );
  }
  if (!look) return <p className="text-sm text-brand-charcoal/60">Loading Look…</p>;

  return (
    <div className="max-w-6xl space-y-10">
      <div>
        <Link to="/admin/looks" className="text-xs uppercase tracking-[0.2em] text-brand-charcoal hover:text-brand-gold-dark"><ArrowLeft className="inline w-3.5 h-3.5" /> All Looks</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">Look {look.lookNumber}</span>
            <h1 className="font-serif text-3xl text-brand-charcoal mt-1">{look.title}</h1>
            <p className="text-xs text-brand-charcoal/60 mt-1">{look.images.length} image(s) · {look.isPublished ? "Published" : "Draft (hidden from the website)"}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {look.isPublished && (
              <a href={`/looks/${look.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 border border-brand-sand text-xs uppercase tracking-[0.15em] font-semibold rounded-sm hover:bg-brand-cream">
                View on site <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {look.isPublished ? (
              <button type="button" disabled={busy} onClick={() => setPublished(false)} className="px-4 py-2.5 border border-brand-charcoal text-xs uppercase tracking-[0.15em] font-semibold rounded-sm disabled:opacity-50">Unpublish</button>
            ) : (
              <button type="button" disabled={busy || look.images.length === 0} onClick={() => setPublished(true)} className="px-4 py-2.5 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.15em] font-semibold rounded-sm disabled:opacity-50" title={look.images.length === 0 ? "Add at least one image first" : undefined}>Publish</button>
            )}
          </div>
        </div>
      </div>

      {error && <AlertBox>{error}</AlertBox>}
      {notice && <AlertBox tone="success">{notice}</AlertBox>}

      <form onSubmit={saveDetails} className="bg-white border border-brand-sand rounded-sm p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label htmlFor="look-title" className={authLabelClass}>Title</label>
          <input id="look-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={authInputClass} maxLength={120} required />
        </div>
        <div>
          <label htmlFor="look-order" className={authLabelClass}>Display order</label>
          <input id="look-order" type="number" min="0" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} className={authInputClass} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="look-description" className={authLabelClass}>Description</label>
          <textarea id="look-description" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={authInputClass} maxLength={2000} />
        </div>
        <label className="flex items-center gap-3 text-sm text-brand-charcoal">
          <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
          Feature on the homepage carousel
        </label>
        <div className="md:col-span-2 flex justify-between items-center gap-4">
          <button type="button" onClick={deleteLook} disabled={busy} className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.15em] font-semibold text-red-800 hover:underline disabled:opacity-50">
            <Trash2 className="w-3.5 h-3.5" /> Delete this Look
          </button>
          <button type="submit" disabled={busy} className="px-6 py-3 bg-brand-charcoal text-brand-ivory text-xs uppercase tracking-[0.2em] font-semibold rounded-sm disabled:opacity-60">Save details</button>
        </div>
      </form>

      <section className="bg-white border border-brand-sand rounded-sm p-6 space-y-4">
        <h2 className="font-serif text-xl text-brand-charcoal">Upload images</h2>
        <p className="text-xs text-brand-charcoal/60">
          <strong>Supported formats:</strong> {IMAGE_FORMATS_LABEL}. <strong>Maximum file size:</strong> {IMAGE_MAX_LABEL} per image. <strong>Image dimensions:</strong> no minimum. Up to 30 images at a time. Each image is checked separately; files that fail are listed with the reason.
        </p>
        <input type="file" multiple accept={IMAGE_ACCEPT} onChange={chooseFiles} disabled={busy} className="text-sm" aria-label="Choose images for this Look" />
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
          <h2 className="font-serif text-xl text-brand-charcoal">Images in this Look</h2>
          <span className="text-xs text-brand-charcoal/60">Order here is the order on the website. The cover appears first in listings.</span>
        </div>
        {look.images.length === 0 && (
          <p className="bg-white border border-dashed border-brand-sand rounded-sm p-10 text-center text-sm text-brand-charcoal/60">No images yet. Upload this Look's photographs above.</p>
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {look.images.map((image, index) => (
            <figure key={image.id} className="bg-white border border-brand-sand rounded-sm p-3 space-y-3">
              <div className="relative">
                <AuthedImage imageId={image.id} alt={image.altText || `${look.title} image ${index + 1}`} className="w-full aspect-[4/5] object-cover rounded-sm" />
                {image.isCoverImage && <span className="absolute top-2 left-2 bg-brand-dark/80 text-brand-ivory text-[9px] uppercase tracking-[0.2em] px-2 py-1 rounded-sm">Cover</span>}
              </div>
              <figcaption className="text-[11px] text-brand-charcoal/60">{image.width} × {image.height} · {formatBytes(image.fileSize)}</figcaption>
              <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-wider">
                {!image.isCoverImage && <button type="button" disabled={busy} onClick={() => setCover(image.id)} className="px-2 py-1 border border-brand-sand rounded-sm hover:bg-brand-cream">Set cover</button>}
                <button type="button" disabled={busy || index === 0} onClick={() => moveImage(index, -1)} className="px-2 py-1 border border-brand-sand rounded-sm disabled:opacity-30" aria-label="Move image earlier"><ArrowUp className="inline w-3 h-3" /></button>
                <button type="button" disabled={busy || index === look.images.length - 1} onClick={() => moveImage(index, 1)} className="px-2 py-1 border border-brand-sand rounded-sm disabled:opacity-30" aria-label="Move image later"><ArrowDown className="inline w-3 h-3" /></button>
                <label className="px-2 py-1 border border-brand-sand rounded-sm hover:bg-brand-cream cursor-pointer">
                  Replace
                  <input type="file" accept={IMAGE_ACCEPT} className="sr-only" disabled={busy} onChange={(e) => replaceImage(image.id, e)} />
                </label>
                <button type="button" disabled={busy} onClick={() => deleteImage(image.id)} className="px-2 py-1 border border-red-200 text-red-800 rounded-sm hover:bg-red-50">Delete</button>
              </div>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
