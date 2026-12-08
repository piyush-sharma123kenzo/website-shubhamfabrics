import { useCallback, useEffect, useState } from "react";
import { adminRequest } from "../api";
import { AlertBox } from "../AuthShell";
import { Field, MediaPicker, inputClass } from "./cmsShared";

const TITLES = {
  ABOUT: { name: "Our World", hint: "Introduction paragraph under the homepage hero.", usesItems: false },
  WORKSHOP: { name: "Inside the Workshop", hint: "Strip of workshop photographs with captions.", usesItems: true },
  TRENDING: { name: "Trending Now", hint: "Shows the featured Looks. Edit Looks in Looks Management.", usesItems: false },
  PRIVATE_VIEWING: { name: "Private Viewing band", hint: "Band that opens the enquiry form.", usesItems: false },
  VALUES: { name: "Crafted with purpose", hint: "Value points, each with a title and a caption.", usesItems: true },
  SHOWROOM: { name: "Showroom", hint: "Showroom call to action near the footer.", usesItems: false },
};

const ITEM_BLANK = { label: "", title: "", caption: "", imagePath: "", image: null, enabled: true };

export default function HomepageManagement() {
  const [sections, setSections] = useState(null);
  const [openKey, setOpenKey] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await adminRequest("/api/admin/cms/homepage");
      setSections(data.sections);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Runs one request, then reloads and shows the message.
  async function run(action, message) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      await load();
      if (message) setNotice(message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function move(index, direction) {
    const keys = sections.map((s) => s.key);
    const target = index + direction;
    if (target < 0 || target >= keys.length) return;
    [keys[index], keys[target]] = [keys[target], keys[index]];
    await run(() => adminRequest("/api/admin/cms/homepage/order", { method: "PUT", body: { keys } }), "Homepage order saved.");
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Homepage Management</h1>
        <p className="mt-1 text-sm text-stone-600">
          Control the sections of the homepage. Switch a section off to hide it. Changes appear on the site as soon as they are saved.
        </p>
      </header>

      {error ? <AlertBox>{error}</AlertBox> : null}
      {notice ? <AlertBox tone="success">{notice}</AlertBox> : null}
      {sections === null && !error ? <p className="text-sm text-stone-500">Loading…</p> : null}

      <ol className="space-y-4">
        {(sections || []).map((section, index) => {
          const meta = TITLES[section.key] || { name: section.key, hint: "", usesItems: false };
          const open = openKey === section.key;
          return (
            <li key={section.key} className="rounded border border-stone-200">
              <div className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{meta.name}</p>
                  <p className="text-xs text-stone-500">{meta.hint}</p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={section.enabled}
                    disabled={busy}
                    onChange={(e) =>
                      run(
                        () => adminRequest(`/api/admin/cms/homepage/${section.key}`, { method: "PATCH", body: { enabled: e.target.checked } }),
                        e.target.checked ? `${meta.name} is shown on the homepage.` : `${meta.name} is hidden.`,
                      )
                    }
                  />
                  Shown
                </label>
                <button type="button" disabled={busy || index === 0} onClick={() => move(index, -1)} className="rounded border border-stone-300 px-2 py-1 text-sm disabled:opacity-40" aria-label={`Move ${meta.name} up`}>
                  Up
                </button>
                <button type="button" disabled={busy || index === sections.length - 1} onClick={() => move(index, 1)} className="rounded border border-stone-300 px-2 py-1 text-sm disabled:opacity-40" aria-label={`Move ${meta.name} down`}>
                  Down
                </button>
                <button type="button" onClick={() => setOpenKey(open ? null : section.key)} className="rounded bg-stone-900 px-3 py-1 text-sm text-white">
                  {open ? "Close" : "Edit"}
                </button>
              </div>

              {open ? (
                <SectionEditor
                  key={section.key + section.updatedAt}
                  section={section}
                  meta={meta}
                  busy={busy}
                  onSaved={() => load().then(() => setNotice(`${meta.name} saved.`))}
                  run={run}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function SectionEditor({ section, meta, busy, run, onSaved }) {
  const [form, setForm] = useState({
    eyebrow: section.eyebrow || "",
    heading: section.heading || "",
    body: section.body || "",
    ctaLabel: section.ctaLabel || "",
    ctaUrl: section.ctaUrl || "",
    image: section.image,
  });
  const [localError, setLocalError] = useState("");

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function saveText(event) {
    event.preventDefault();
    setLocalError("");
    try {
      await adminRequest(`/api/admin/cms/homepage/${section.key}`, {
        method: "PATCH",
        body: {
          eyebrow: form.eyebrow,
          heading: form.heading,
          body: form.body,
          ctaLabel: form.ctaLabel,
          ctaUrl: form.ctaUrl,
          mediaId: form.image?.id ?? null,
        },
      });
      await onSaved();
    } catch (err) {
      setLocalError(err.message);
    }
  }

  return (
    <div className="space-y-6 border-t border-stone-200 p-4">
      <form onSubmit={saveText} className="grid gap-4 md:grid-cols-2">
        <Field label="Small line above the heading">
          <input className={inputClass} value={form.eyebrow} onChange={(e) => set("eyebrow", e.target.value)} maxLength={120} />
        </Field>
        <Field label="Heading">
          <input className={inputClass} value={form.heading} onChange={(e) => set("heading", e.target.value)} maxLength={200} />
        </Field>
        <div className="md:col-span-2">
          <Field label="Body text">
            <textarea className={inputClass} rows={4} value={form.body} onChange={(e) => set("body", e.target.value)} maxLength={2000} />
          </Field>
        </div>
        <Field label="Button text">
          <input className={inputClass} value={form.ctaLabel} onChange={(e) => set("ctaLabel", e.target.value)} maxLength={60} />
        </Field>
        <Field label="Button link" hint="A page on this website such as /looks, or https://. Leave empty for the enquiry form.">
          <input className={inputClass} value={form.ctaUrl} onChange={(e) => set("ctaUrl", e.target.value)} />
        </Field>
        <div className="md:col-span-2">
          <MediaPicker value={form.image?.id ?? null} preview={form.image?.thumb} onChange={(asset) => set("image", asset)} label="Section image (optional)" />
        </div>
        {localError ? <div className="md:col-span-2"><AlertBox>{localError}</AlertBox></div> : null}
        <div className="md:col-span-2">
          <button type="submit" disabled={busy} className="rounded bg-stone-900 px-4 py-2 text-sm text-white disabled:opacity-50">
            Save section text
          </button>
        </div>
      </form>

      {meta.usesItems ? <ItemsEditor section={section} busy={busy} run={run} /> : null}
    </div>
  );
}

function ItemsEditor({ section, busy, run }) {
  const [adding, setAdding] = useState(false);
  const items = section.items || [];

  async function addItem() {
    setAdding(true);
    await run(
      () => adminRequest(`/api/admin/cms/homepage/${section.key}/items`, { method: "POST", body: { ...ITEM_BLANK, image: undefined } }),
      "Item added. Fill in its details below.",
    );
    setAdding(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">Items</h3>
        <button type="button" disabled={busy || adding || items.length >= 12} onClick={addItem} className="rounded border border-stone-900 px-3 py-1 text-sm disabled:opacity-40">
          Add item
        </button>
      </div>
      {items.length === 0 ? <p className="text-sm text-stone-500">No items yet.</p> : null}
      {items.map((item) => (
        <ItemRow key={item.id + item.title + item.caption + item.label + (item.image?.id || "") + item.enabled} item={item} busy={busy} run={run} />
      ))}
    </div>
  );
}

function ItemRow({ item, busy, run }) {
  const [form, setForm] = useState({
    label: item.label || "",
    title: item.title || "",
    caption: item.caption || "",
    imagePath: item.imagePath || "",
    image: item.image,
    enabled: item.enabled,
  });

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="grid gap-3 rounded border border-stone-200 p-3 md:grid-cols-2">
      <Field label="Label">
        <input className={inputClass} value={form.label} onChange={(e) => set("label", e.target.value)} maxLength={80} />
      </Field>
      <Field label="Title (also used as alt text)">
        <input className={inputClass} value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
      </Field>
      <div className="md:col-span-2">
        <Field label="Caption">
          <input className={inputClass} value={form.caption} onChange={(e) => set("caption", e.target.value)} maxLength={500} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <MediaPicker value={form.image?.id ?? null} preview={form.image?.thumb} onChange={(asset) => set("image", asset)} label="Image from Media Library" />
        <p className="mt-1 text-xs text-stone-500">If no image is chosen, the site uses the built-in workshop photo{form.imagePath ? ` (${form.imagePath})` : ""}.</p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.enabled} onChange={(e) => set("enabled", e.target.checked)} />
        Shown on the site
      </label>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(
              () =>
                adminRequest(`/api/admin/cms/homepage-items/${item.id}`, {
                  method: "PATCH",
                  body: { label: form.label, title: form.title, caption: form.caption, enabled: form.enabled, mediaId: form.image?.id ?? null },
                }),
              "Item saved.",
            )
          }
          className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
        >
          Save item
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (window.confirm("Remove this item?")) run(() => adminRequest(`/api/admin/cms/homepage-items/${item.id}`, { method: "DELETE" }), "Item removed.");
          }}
          className="text-sm text-red-700 underline disabled:opacity-50"
        >
          Remove
        </button>
      </div>
    </div>
  );
}
