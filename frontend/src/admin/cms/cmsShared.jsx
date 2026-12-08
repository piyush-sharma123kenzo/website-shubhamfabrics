import { useEffect, useState } from "react";
import { adminRequest } from "../api";
import { absoluteImageUrl } from "../../lib/looksApi";
import { authInputClass, authLabelClass } from "../AuthShell";

export const STATE_LABELS = {
  DRAFT: { label: "Draft", tone: "bg-stone-100 text-stone-700" },
  SCHEDULED: { label: "Scheduled", tone: "bg-sky-100 text-sky-800" },
  LIVE: { label: "Live", tone: "bg-emerald-100 text-emerald-800" },
  EXPIRED: { label: "Expired", tone: "bg-amber-100 text-amber-800" },
  ARCHIVED: { label: "Archived", tone: "bg-stone-200 text-stone-600" },
};

export function StateBadge({ state }) {
  const info = STATE_LABELS[state] || STATE_LABELS.DRAFT;
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${info.tone}`}>{info.label}</span>;
}

// Browsers show local time; the server stores UTC. These convert between the two for <input type="datetime-local">.
export function isoToLocalInput(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function localInputToIso(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function formatWhen(iso) {
  if (!iso) return "No date";
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className={authLabelClass}>{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-stone-500">{hint}</span> : null}
    </label>
  );
}

export const inputClass = authInputClass;

// Choose an image from the Media Library. Only the Media Library is used; no separate upload here.
// value: the selected media id. preview: its thumbnail path, when the saved item already provides one.
// onChange receives the chosen asset ({ id, thumb, full, altText }) or null when cleared.
export function MediaPicker({ value, preview, onChange, label = "Background image" }) {
  const [open, setOpen] = useState(false);
  const [assets, setAssets] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || assets) return;
    adminRequest("/api/admin/media/assets?pageSize=100")
      .then((data) => setAssets(data.items))
      .catch((err) => setError(err.message));
  }, [open, assets]);

  return (
    <div>
      <span className={authLabelClass}>{label}</span>
      <div className="mt-1 flex items-center gap-3">
        {value && preview ? (
          <img src={absoluteImageUrl(preview)} alt="" className="h-16 w-24 rounded object-cover bg-stone-100" />
        ) : value ? (
          <div className="flex h-16 w-24 items-center justify-center rounded bg-stone-100 text-center text-xs text-stone-500">Image selected</div>
        ) : (
          <div className="flex h-16 w-24 items-center justify-center rounded bg-stone-100 text-xs text-stone-500">None</div>
        )}
        <button type="button" onClick={() => setOpen((v) => !v)} className="rounded border border-stone-300 px-3 py-2 text-sm hover:bg-stone-50">
          {open ? "Close" : value ? "Change" : "Choose image"}
        </button>
        {value ? (
          <button type="button" onClick={() => onChange(null)} className="text-sm text-stone-600 underline">
            Remove
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="mt-3 rounded border border-stone-200 p-3">
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          {!assets && !error ? <p className="text-sm text-stone-500">Loading images…</p> : null}
          {assets && assets.length === 0 ? <p className="text-sm text-stone-500">No images yet. Upload them in Media Library first.</p> : null}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {(assets || []).map((asset) => (
              <button
                key={asset.id}
                type="button"
                onClick={() => {
                  onChange({ id: asset.id, thumb: asset.thumb, full: asset.full, altText: asset.altText || "" });
                  setOpen(false);
                }}
                className={`overflow-hidden rounded border-2 ${value === asset.id ? "border-stone-900" : "border-transparent"}`}
                title={asset.altText || asset.imageName}
              >
                <img src={absoluteImageUrl(asset.thumb)} alt={asset.altText || ""} className="h-20 w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
