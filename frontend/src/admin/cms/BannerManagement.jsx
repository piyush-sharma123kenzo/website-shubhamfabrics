import { useCallback, useEffect, useMemo, useState } from "react";
import { adminRequest } from "../api";
import { absoluteImageUrl } from "../../lib/looksApi";
import { AlertBox } from "../AuthShell";
import { Field, MediaPicker, StateBadge, formatWhen, inputClass, isoToLocalInput, localInputToIso } from "./cmsShared";

const CATEGORIES = [
  ["HOMEPAGE_HERO", "Homepage hero"],
  ["FESTIVAL", "Festival"],
  ["PROMOTIONAL", "Promotional"],
  ["COLLECTION", "Collection"],
  ["NEW_ARRIVAL", "New arrival"],
  ["SPECIAL_OCCASION", "Special occasion"],
];

const EMPTY = {
  id: null,
  internalName: "",
  category: "PROMOTIONAL",
  status: "DRAFT",
  eyebrow: "",
  heading: "",
  subheading: "",
  message: "",
  ctaLabel: "",
  ctaUrl: "",
  background: null,
  textColor: "#FFFFFF",
  backgroundColor: "#1A1A1A",
  overlayColor: "#000000",
  overlayOpacity: 35,
  headingSize: 48,
  subheadingSize: 18,
  fontWeight: 600,
  alignment: "CENTER",
  verticalPosition: "CENTER",
  gradient: "NONE",
  heightDesktop: 520,
  heightMobile: 420,
  priority: 0,
  startsAt: "",
  endsAt: "",
  liveState: "DRAFT",
};

const PREVIEWS = [
  { key: "desktop", label: "Desktop", width: 960 },
  { key: "tablet", label: "Tablet", width: 640 },
  { key: "mobile", label: "Mobile", width: 360 },
];

function fromBanner(banner) {
  return {
    ...EMPTY,
    ...banner,
    background: banner.background,
    startsAt: isoToLocalInput(banner.startsAt),
    endsAt: isoToLocalInput(banner.endsAt),
    ctaUrl: banner.ctaUrl || "",
    eyebrow: banner.eyebrow || "",
    subheading: banner.subheading || "",
    message: banner.message || "",
    ctaLabel: banner.ctaLabel || "",
  };
}

function toBody(form) {
  return {
    internalName: form.internalName,
    category: form.category,
    status: form.status,
    eyebrow: form.eyebrow,
    heading: form.heading,
    subheading: form.subheading,
    message: form.message,
    ctaLabel: form.ctaLabel,
    ctaUrl: form.ctaUrl,
    backgroundMediaId: form.background?.id ?? null,
    textColor: form.textColor,
    backgroundColor: form.backgroundColor,
    overlayColor: form.overlayColor,
    overlayOpacity: Number(form.overlayOpacity),
    headingSize: Number(form.headingSize),
    subheadingSize: Number(form.subheadingSize),
    fontWeight: Number(form.fontWeight),
    alignment: form.alignment,
    verticalPosition: form.verticalPosition,
    gradient: form.gradient,
    heightDesktop: Number(form.heightDesktop),
    heightMobile: Number(form.heightMobile),
    priority: Number(form.priority),
    startsAt: localInputToIso(form.startsAt),
    endsAt: localInputToIso(form.endsAt),
  };
}

// Mirrors the public banner so the admin sees roughly what visitors will see.
function BannerPreview({ form, width }) {
  const scale = width / 960;
  const overlay = `${form.overlayColor}${Math.round((Number(form.overlayOpacity) / 100) * 255).toString(16).padStart(2, "0")}`;
  const gradient =
    form.gradient === "BOTTOM"
      ? `linear-gradient(to top, ${overlay}, transparent)`
      : form.gradient === "LEFT"
        ? `linear-gradient(to right, ${overlay}, transparent)`
        : null;
  const height = width < 500 ? Number(form.heightMobile) : Number(form.heightDesktop);
  const justify = { LEFT: "flex-start", CENTER: "center", RIGHT: "flex-end" }[form.alignment];
  const vertical = { TOP: "flex-start", CENTER: "center", BOTTOM: "flex-end" }[form.verticalPosition];
  const textAlign = form.alignment.toLowerCase();
  return (
    <div className="overflow-hidden rounded border border-stone-200" style={{ width: width * scale, maxWidth: "100%" }}>
      <div
        className="relative flex w-full overflow-hidden"
        style={{
          aspectRatio: `${width} / ${height}`,
          backgroundColor: form.backgroundColor,
          backgroundImage: form.background?.full ? `url(${absoluteImageUrl(form.background.full)})` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
          color: form.textColor,
        }}
      >
        <div className="absolute inset-0" style={{ backgroundColor: overlay, backgroundImage: gradient || undefined }} />
        <div
          className="relative flex w-full flex-col p-6"
          style={{ alignItems: justify, justifyContent: vertical, textAlign }}
        >
          {form.eyebrow ? <p className="text-xs tracking-[0.2em] uppercase opacity-90">{form.eyebrow}</p> : null}
          <h3 className="mt-2 leading-tight" style={{ fontSize: Math.max(14, form.headingSize * (width / 960)), fontWeight: form.fontWeight }}>
            {form.heading || "Your heading"}
          </h3>
          {form.subheading ? <p className="mt-2" style={{ fontSize: Math.max(10, form.subheadingSize * (width / 960)) }}>{form.subheading}</p> : null}
          {form.ctaLabel ? <span className="mt-4 inline-block border border-current px-4 py-2 text-xs tracking-wide uppercase">{form.ctaLabel}</span> : null}
        </div>
      </div>
    </div>
  );
}

export default function BannerManagement() {
  const [banners, setBanners] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await adminRequest("/api/admin/cms/banners");
      setBanners(data.banners);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    if (!banners) return [];
    return filter === "ALL" ? banners : banners.filter((b) => b.liveState === filter);
  }, [banners, filter]);

  function open(banner) {
    setNotice("");
    setError("");
    setForm(banner ? fromBanner(banner) : { ...EMPTY });
  }

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = toBody(form);
      if (form.id) {
        const data = await adminRequest(`/api/admin/cms/banners/${form.id}`, { method: "PATCH", body });
        setForm(fromBanner(data.banner));
      } else {
        const data = await adminRequest("/api/admin/cms/banners", { method: "POST", body: { ...body, status: "DRAFT" } });
        setForm(fromBanner(data.banner));
      }
      setNotice("Banner saved.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status) {
    if (!form?.id) return;
    setBusy(true);
    setError("");
    try {
      const data = await adminRequest(`/api/admin/cms/banners/${form.id}/status`, { method: "PUT", body: { status } });
      setForm(fromBanner(data.banner));
      setNotice(status === "PUBLISHED" ? "Banner published. It shows on the site during its dates." : `Banner moved to ${status.toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function duplicate() {
    if (!form?.id) return;
    setBusy(true);
    try {
      const data = await adminRequest(`/api/admin/cms/banners/${form.id}/duplicate`, { method: "POST" });
      setForm(fromBanner(data.banner));
      setNotice("Copy created as a draft.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!form?.id || !window.confirm(`Delete "${form.internalName}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await adminRequest(`/api/admin/cms/banners/${form.id}`, { method: "DELETE" });
      setForm(null);
      setNotice("Banner deleted.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Banner Management</h1>
        <p className="mt-1 text-sm text-stone-600">Promotional banners for the website. Drafts stay hidden. Published banners show during their start and end dates.</p>
      </header>

      {error ? <AlertBox>{error}</AlertBox> : null}
      {notice ? <AlertBox tone="success">{notice}</AlertBox> : null}

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <select className={inputClass} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="ALL">All banners</option>
              <option value="LIVE">Live</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="DRAFT">Drafts</option>
              <option value="EXPIRED">Expired</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <button type="button" onClick={() => open(null)} className="whitespace-nowrap rounded bg-stone-900 px-3 py-2 text-sm text-white">
              New banner
            </button>
          </div>
          {banners === null ? <p className="text-sm text-stone-500">Loading…</p> : null}
          {banners && visible.length === 0 ? <p className="text-sm text-stone-500">No banners here yet.</p> : null}
          <ul className="space-y-2">
            {visible.map((banner) => (
              <li key={banner.id}>
                <button
                  type="button"
                  onClick={() => open(banner)}
                  className={`w-full rounded border p-3 text-left hover:bg-stone-50 ${form?.id === banner.id ? "border-stone-900" : "border-stone-200"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{banner.internalName}</span>
                    <StateBadge state={banner.liveState} />
                  </div>
                  <p className="mt-1 truncate text-xs text-stone-500">{banner.heading}</p>
                  <p className="mt-1 text-xs text-stone-500">
                    {banner.startsAt || banner.endsAt ? `${formatWhen(banner.startsAt)} → ${formatWhen(banner.endsAt)}` : "Always on when published"}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {form ? (
          <form onSubmit={save} className="space-y-8">
            <section className="grid gap-4 rounded border border-stone-200 p-5 md:grid-cols-2">
              <h2 className="text-lg font-semibold md:col-span-2">Content</h2>
              <Field label="Internal name" hint="Only you see this. For example: Summer sale 2027.">
                <input className={inputClass} value={form.internalName} onChange={(e) => set("internalName", e.target.value)} maxLength={150} required />
              </Field>
              <Field label="Category">
                <select className={inputClass} value={form.category} onChange={(e) => set("category", e.target.value)}>
                  {CATEGORIES.map(([value, text]) => (
                    <option key={value} value={value}>{text}</option>
                  ))}
                </select>
              </Field>
              <Field label="Eyebrow" hint="Small line above the heading. Optional.">
                <input className={inputClass} value={form.eyebrow} onChange={(e) => set("eyebrow", e.target.value)} maxLength={80} />
              </Field>
              <Field label="Heading">
                <input className={inputClass} value={form.heading} onChange={(e) => set("heading", e.target.value)} maxLength={160} required />
              </Field>
              <Field label="Subheading">
                <input className={inputClass} value={form.subheading} onChange={(e) => set("subheading", e.target.value)} maxLength={300} />
              </Field>
              <Field label="Message" hint="Optional longer line of text.">
                <input className={inputClass} value={form.message} onChange={(e) => set("message", e.target.value)} maxLength={600} />
              </Field>
              <Field label="Button text">
                <input className={inputClass} value={form.ctaLabel} onChange={(e) => set("ctaLabel", e.target.value)} maxLength={60} />
              </Field>
              <Field label="Button link" hint="A page on this website, such as /looks, or a full https:// address.">
                <input className={inputClass} value={form.ctaUrl} onChange={(e) => set("ctaUrl", e.target.value)} placeholder="/looks" />
              </Field>
            </section>

            <section className="grid gap-4 rounded border border-stone-200 p-5 md:grid-cols-2">
              <h2 className="text-lg font-semibold md:col-span-2">Image and colours</h2>
              <div className="md:col-span-2">
                <MediaPicker
                  value={form.background?.id ?? null}
                  preview={form.background?.thumb}
                  onChange={(asset) => set("background", asset)}
                />
              </div>
              <Field label="Text colour">
                <input type="color" className="h-10 w-full rounded border border-stone-300" value={form.textColor} onChange={(e) => set("textColor", e.target.value.toUpperCase())} />
              </Field>
              <Field label="Background colour" hint="Shown behind the image, and when there is no image.">
                <input type="color" className="h-10 w-full rounded border border-stone-300" value={form.backgroundColor} onChange={(e) => set("backgroundColor", e.target.value.toUpperCase())} />
              </Field>
              <Field label="Overlay colour">
                <input type="color" className="h-10 w-full rounded border border-stone-300" value={form.overlayColor} onChange={(e) => set("overlayColor", e.target.value.toUpperCase())} />
              </Field>
              <Field label={`Overlay opacity: ${form.overlayOpacity}%`} hint="Darkens the image so the text stays readable.">
                <input type="range" min={0} max={90} value={form.overlayOpacity} onChange={(e) => set("overlayOpacity", e.target.value)} />
              </Field>
              <Field label="Gradient">
                <select className={inputClass} value={form.gradient} onChange={(e) => set("gradient", e.target.value)}>
                  <option value="NONE">None</option>
                  <option value="BOTTOM">Fade from bottom</option>
                  <option value="LEFT">Fade from left</option>
                </select>
              </Field>
            </section>

            <section className="grid gap-4 rounded border border-stone-200 p-5 md:grid-cols-3">
              <h2 className="text-lg font-semibold md:col-span-3">Layout</h2>
              <Field label="Text alignment">
                <select className={inputClass} value={form.alignment} onChange={(e) => set("alignment", e.target.value)}>
                  <option value="LEFT">Left</option>
                  <option value="CENTER">Centre</option>
                  <option value="RIGHT">Right</option>
                </select>
              </Field>
              <Field label="Vertical position">
                <select className={inputClass} value={form.verticalPosition} onChange={(e) => set("verticalPosition", e.target.value)}>
                  <option value="TOP">Top</option>
                  <option value="CENTER">Middle</option>
                  <option value="BOTTOM">Bottom</option>
                </select>
              </Field>
              <Field label="Heading size (px)">
                <input type="number" className={inputClass} min={16} max={120} value={form.headingSize} onChange={(e) => set("headingSize", e.target.value)} />
              </Field>
              <Field label="Subheading size (px)">
                <input type="number" className={inputClass} min={10} max={60} value={form.subheadingSize} onChange={(e) => set("subheadingSize", e.target.value)} />
              </Field>
              <Field label="Font weight" hint="300 light to 800 extra bold.">
                <input type="number" className={inputClass} min={300} max={800} step={100} value={form.fontWeight} onChange={(e) => set("fontWeight", e.target.value)} />
              </Field>
              <Field label="Desktop height (px)">
                <input type="number" className={inputClass} min={200} max={900} value={form.heightDesktop} onChange={(e) => set("heightDesktop", e.target.value)} />
              </Field>
              <Field label="Mobile height (px)">
                <input type="number" className={inputClass} min={200} max={900} value={form.heightMobile} onChange={(e) => set("heightMobile", e.target.value)} />
              </Field>
            </section>

            <section className="space-y-4 rounded border border-stone-200 p-5">
              <h2 className="text-lg font-semibold">Preview</h2>
              <p className="text-xs text-stone-500">Approximate. The live site may differ slightly in font and spacing.</p>
              <div className="flex flex-col gap-6 overflow-x-auto">
                {PREVIEWS.map((p) => (
                  <div key={p.key}>
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">{p.label}</p>
                    <BannerPreview form={form} width={p.width} />
                  </div>
                ))}
              </div>
            </section>

            <section className="grid gap-4 rounded border border-stone-200 p-5 md:grid-cols-3">
              <h2 className="text-lg font-semibold md:col-span-3">Schedule and priority</h2>
              <Field label="Starts" hint="Leave empty to start straight away. Saved in UTC.">
                <input type="datetime-local" className={inputClass} value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
              </Field>
              <Field label="Ends" hint="Leave empty to keep it running.">
                <input type="datetime-local" className={inputClass} value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} />
              </Field>
              <Field label="Priority" hint="Higher numbers show first when several banners are live.">
                <input type="number" className={inputClass} min={-999} max={999} value={form.priority} onChange={(e) => set("priority", e.target.value)} />
              </Field>
            </section>

            <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-stone-200 bg-white py-4">
              <button type="submit" disabled={busy} className="rounded bg-stone-900 px-4 py-2 text-sm text-white disabled:opacity-50">
                {form.id ? "Save changes" : "Create draft"}
              </button>
              {form.id && form.status !== "PUBLISHED" ? (
                <button type="button" disabled={busy} onClick={() => setStatus("PUBLISHED")} className="rounded border border-stone-900 px-4 py-2 text-sm disabled:opacity-50">
                  Publish
                </button>
              ) : null}
              {form.id && form.status === "PUBLISHED" ? (
                <button type="button" disabled={busy} onClick={() => setStatus("DRAFT")} className="rounded border border-stone-400 px-4 py-2 text-sm disabled:opacity-50">
                  Unpublish
                </button>
              ) : null}
              {form.id ? (
                <button type="button" disabled={busy} onClick={duplicate} className="rounded border border-stone-300 px-4 py-2 text-sm disabled:opacity-50">
                  Duplicate
                </button>
              ) : null}
              {form.id && form.status !== "ARCHIVED" ? (
                <button type="button" disabled={busy} onClick={() => setStatus("ARCHIVED")} className="rounded border border-stone-300 px-4 py-2 text-sm disabled:opacity-50">
                  Archive
                </button>
              ) : null}
              {form.id ? (
                <button type="button" disabled={busy} onClick={remove} className="ml-auto text-sm text-red-700 underline disabled:opacity-50">
                  Delete
                </button>
              ) : null}
              <StateBadge state={form.liveState} />
            </div>
          </form>
        ) : (
          <p className="text-sm text-stone-500">Choose a banner on the left, or create a new one.</p>
        )}
      </div>
    </div>
  );
}
