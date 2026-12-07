export default function ModulePlaceholder({ title, stage }) {
  return (
    <div className="max-w-3xl">
      <span className="text-[10px] uppercase tracking-[0.25em] text-brand-gold-dark font-semibold">Module</span>
      <h1 className="font-serif text-3xl text-brand-charcoal mt-1">{title}</h1>
      <div className="mt-8 bg-brand-cream/70 border border-brand-sand rounded-sm p-8">
        <p className="text-sm text-brand-charcoal/80">
          This module is part of {stage ? `Stage ${stage}` : "a later stage"} of the admin build plan. It is not yet connected to the database,
          so no content can be managed here yet.
        </p>
      </div>
    </div>
  );
}
