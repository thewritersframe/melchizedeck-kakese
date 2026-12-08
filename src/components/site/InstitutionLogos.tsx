import { useCollection } from "@/lib/cms";

/** Logos of institutions and programmes I have worked with or been part of. Managed in Admin > Collections > Institutions (logos). */
export function InstitutionLogos({ compact = false }: { compact?: boolean }) {
  const { data = [] } = useCollection("institution");
  const items = data.filter((i) => i.title || i.image_url);
  if (!items.length) return null;
  return (
    <section aria-labelledby="institutions-title" className={`border-t border-border/40 bg-background ${compact ? "py-10" : "py-16"}`}>
      <div className="mx-auto max-w-6xl px-6 text-center">
        <p id="institutions-title" className="font-accent text-xs uppercase tracking-[0.3em] text-gold">Programmes and institutions I have been part of</p>
        <ul className="mt-8 flex flex-wrap items-stretch justify-center gap-4">
          {items.map((i) => {
            const url = typeof i.meta?.url === "string" ? i.meta.url.trim() : "";
            const role = typeof i.meta?.relationship === "string" ? i.meta.relationship.trim() : "";
            const tile = (
              <div className="group flex h-full w-40 flex-col items-center justify-center gap-2 rounded-lg border border-border/60 bg-[#f6f1e7] px-4 py-4 text-[#1a1206] transition hover:-translate-y-0.5 hover:border-gold/60">
                {i.image_url ? (
                  <img src={i.image_url} alt={i.title} loading="lazy" decoding="async"
                    className="max-h-12 w-auto max-w-full object-contain opacity-80 grayscale transition group-hover:opacity-100 group-hover:grayscale-0" />
                ) : (
                  <span className="font-serif text-base leading-tight">{i.title}</span>
                )}
                {role && <span className="text-[11px] uppercase tracking-wider text-[#5a4a30]">{role}</span>}
              </div>
            );
            return (
              <li key={i.id} className="flex">
                {url ? <a href={url} target="_blank" rel="noopener noreferrer" aria-label={i.title} className="flex">{tile}</a> : tile}
              </li>
            );
          })}
        </ul>
        {!compact && <p className="mt-6 text-xs text-muted-foreground">Logos belong to their respective organisations and are shown to describe where I have taken part.</p>}
      </div>
    </section>
  );
}
