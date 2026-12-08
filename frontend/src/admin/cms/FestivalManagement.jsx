import { useCallback, useEffect, useState } from "react";
import { adminRequest } from "../api";
import { AlertBox } from "../AuthShell";
import { Field, MediaPicker, StateBadge, formatWhen, inputClass, isoToLocalInput, localInputToIso } from "./cmsShared";

const EMPTY = {
  id: null,
  name: "",
  headline: "",
  subheading: "",
  greeting: "",
  ctaLabel: "",
  ctaUrl: "",
  background: null,
  textColor: "#FFFFFF",
  backgroundColor: "#1A1A1A",
  overlayOpacity: 35,
  startsAt: "",
  endsAt: "",
  priority: 0,
  status: "DRAFT",
  liveState: "DRAFT",
};

function fromFestival(f) {
  return {
    ...EMPTY,
    ...f,
    background: f.background,
    subheading: f.subheading || "",
    greeting: f.greeting || "",
    ctaLabel: f.ctaLabel || "",
    ctaUrl: f.ctaUrl || "",
    startsAt: isoToLocalInput(f.startsAt),
    endsAt: isoToLocalInput(f.endsAt),
  };
}

function toBody(form) {
  return {
    name: form.name,
    headline: form.headline,
    subheading: form.subheading,
    greeting: form.greeting,
    ctaLabel: form.ctaLabel,
    ctaUrl: form.ctaUrl,
    backgroundMediaId: form.background?.id ?? null,
    textColor: form.textColor,
    backgroundColor: form.backgroundColor,
    overlayOpacity: Number(form.overlayOpacity),
    priority: Number(form.priority),
    startsAt: localInputToIso(form.startsAt),
    endsAt: localInputToIso(form.endsAt),
  };
}

export default function FestivalManagement() {
  const [festivals, setFestivals] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await adminRequest("/api/admin/cms/festivals");
      setFestivals(data.festivals);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = toBody(form);
      const data = form.id
        ? await adminRequest(`/api/admin/cms/festivals/${form.id}`, { method: "PATCH", body })
        : await adminRequest("/api/admin/cms/festivals", { method: "POST", body: { ...body, status: "DRAFT" } });
      setForm(fromFestival(data.festival));
      setNotice("Festival greeting saved.");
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
      const data = await adminRequest(`/api/admin/cms/festivals/${form.id}/status`, { method: "PUT", body: { status } });
      setForm(fromFestival(data.festival));
      setNotice(status === "PUBLISHED" ? "Published. It shows on the site between its dates." : `Moved to ${status.toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!form?.id || !window.confirm(`Delete "${form.name}"?`)) return;
    setBusy(true);
    try {
      await adminRequest(`/api/admin/cms/festivals/${form.id}`, { method: "DELETE" });
      setForm(null);
      setNotice("Festival greeting deleted.");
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
        <h1 className="text-2xl font-semibold">Festival &amp; Wishes</h1>
        <p className="mt-1 text-sm text-stone-600">
          Greetings for festivals and occasions. A greeting shows on the homepage only between its start and end dates. Dates are saved in UTC.
        </p>
      </header>

      {error ? <AlertBox>{error}</AlertBox> : null}
      {notice ? <AlertBox tone="success">{notice}</AlertBox> : null}

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <section className="space-y-3">
          <button type="button" onClick={() => setForm({ ...EMPTY })} className="w-full rounded bg-stone-900 px-3 py-2 text-sm text-white">
            New greeting
          </button>
          {festivals === null ? <p className="text-sm text-stone-500">Loading…</p> : null}
          {festivals && festivals.length === 0 ? <p className="text-sm text-stone-500">No greetings yet.</p> : null}
          <ul className="space-y-2">
            {(festivals || []).map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => setForm(fromFestival(f))} className={`w-full rounded border p-3 text-left hover:bg-stone-50 ${form?.id === f.id ? "border-stone-900" : "border-stone-200"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{f.name}</span>
                    <StateBadge state={f.liveState} />
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    {formatWhen(f.startsAt)} → {formatWhen(f.endsAt)}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {form ? (
          <form onSubmit={save} className="space-y-6">
            <section className="grid gap-4 rounded border border-stone-200 p-5 md:grid-cols-2">
              <h2 className="text-lg font-semibold md:col-span-2">Greeting</h2>
              <Field label="Festival name" hint="Only you see this. For example: Diwali 2027.">
                <input className={inputClass} value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={100} required />
              </Field>
              <Field label="Headline">
                <input className={inputClass} value={form.headline} onChange={(e) => set("headline", e.target.value)} maxLength={160} required />
              </Field>
              <Field label="Subheading">
                <input className={inputClass} value={form.subheading} onChange={(e) => set("subheading", e.target.value)} maxLength={300} />
              </Field>
              <Field label="Message" hint="A short greeting from the team.">
                <input className={inputClass} value={form.greeting} onChange={(e) => set("greeting", e.target.value)} maxLength={600} />
              </Field>
              <Field label="Button text">
                <input className={inputClass} value={form.ctaLabel} onChange={(e) => set("ctaLabel", e.target.value)} maxLength={60} />
              </Field>
              <Field label="Button link" hint="A page on this website, such as /looks.">
                <input className={inputClass} value={form.ctaUrl} onChange={(e) => set("ctaUrl", e.target.value)} placeholder="/looks" />
              </Field>
            </section>

            <section className="grid gap-4 rounded border border-stone-200 p-5 md:grid-cols-2">
              <h2 className="text-lg font-semibold md:col-span-2">Look</h2>
              <div className="md:col-span-2">
                <MediaPicker value={form.background?.id ?? null} preview={form.background?.thumb} onChange={(asset) => set("background", asset)} label="Background image" />
              </div>
              <Field label="Text colour">
                <input type="color" className="h-10 w-full rounded border border-stone-300" value={form.textColor} onChange={(e) => set("textColor", e.target.value.toUpperCase())} />
              </Field>
              <Field label="Background colour">
                <input type="color" className="h-10 w-full rounded border border-stone-300" value={form.backgroundColor} onChange={(e) => set("backgroundColor", e.target.value.toUpperCase())} />
              </Field>
              <Field label={`Overlay opacity: ${form.overlayOpacity}%`}>
                <input type="range" min={0} max={90} value={form.overlayOpacity} onChange={(e) => set("overlayOpacity", e.target.value)} />
              </Field>
            </section>

            <section className="grid gap-4 rounded border border-stone-200 p-5 md:grid-cols-3">
              <h2 className="text-lg font-semibold md:col-span-3">Schedule</h2>
              <Field label="Starts" hint="Required.">
                <input type="datetime-local" className={inputClass} value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} required />
              </Field>
              <Field label="Ends" hint="Required. The greeting stops showing at this time.">
                <input type="datetime-local" className={inputClass} value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} required />
              </Field>
              <Field label="Priority" hint="If two greetings overlap, the higher number shows.">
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
                <button type="button" disabled={busy} onClick={remove} className="ml-auto text-sm text-red-700 underline disabled:opacity-50">
                  Delete
                </button>
              ) : null}
              <StateBadge state={form.liveState} />
            </div>
          </form>
        ) : (
          <p className="text-sm text-stone-500">Choose a greeting on the left, or create a new one.</p>
        )}
      </div>
    </div>
  );
}
