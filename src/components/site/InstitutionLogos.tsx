import { useCollection, useSection, type ContentItem } from "@/lib/cms";

/**
 * Institutions and programmes I have worked with or been part of, grouped under headings
 * (e.g. "Programme partners", "Delegations", "Sponsors"). Managed in Admin > Collections > Institutions (logos).
 * Logos keep their own colours and sit on a light frosted-glass panel over the hero picture.
 */
const SIZES: Record<string, { h: number; w: number }> = {
  small: { h: 34, w: 110 },
  medium: { h: 48, w: 150 },
  large: { h: 72, w: 220 },
};

function text(v: unknown) { return typeof v === "string" ? v.trim() : ""; }

function Logo({ item }: { item: ContentItem }) {
  const size = SIZES[text(item.meta?.size).toLowerCase()] ?? SIZES.medium;
  const url = text(item.meta?.url);
  const role = text(item.meta?.relationship);
  const body = item.image_url ? (
    <img src={item.image_url} alt={item.title} title={role ? `${item.title} · ${role}` : item.title} loading="lazy" decoding="async"
      style={{ maxHeight: size.h, maxWidth: size.w }} className="h-auto w-auto object-contain" />
  ) : (
    <span className="font-serif text-base leading-tight text-neutral-800">{item.title}</span>
  );
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={item.title} className="flex items-center justify-center transition hover:scale-105">{body}</a>
  ) : (
    <div className="flex items-center justify-center">{body}</div>
  );
}

export function InstitutionLogos({ compact = false }: { compact?: boolean }) {
  const { data = [] } = useCollection("institution");
  const { data: hero } = useSection<{ posterUrl?: string }>("home", "hero");
  const poster = (hero?.content?.posterUrl || "").trim() || "/20260705_145620.jpg";
  const items = data.filter((i) => i.title || i.image_url);
  if (!items.length) return null;

  const groups: { name: string; items: ContentItem[] }[] = [];
  items.forEach((i) => {
    const name = text(i.meta?.group);
    let g = groups.find((x) => x.name === name);
    if (!g) { g = { name, items: [] }; groups.push(g); }
    g.items.push(i);
  });

  return (
    <section aria-labelledby="institutions-title" className={`relative isolate overflow-hidden border-t border-border/40 ${compact ? "py-10" : "py-16"}`}>
      <div aria-hidden className="absolute inset-0 -z-10 bg-cover bg-center" style={{ backgroundImage: `url("${poster}")` }} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-black/55" />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-2xl border border-white/50 bg-white/65 px-5 py-10 text-neutral-900 shadow-2xl shadow-black/30 backdrop-blur-xl sm:px-10">
          <h2 id="institutions-title" className="text-center font-serif text-2xl text-neutral-900 md:text-3xl">Programmes and institutions I have been part of</h2>
          <div className="mt-10 space-y-12">
            {groups.map((g) => (
              <div key={g.name || "other"}>
                {g.name && (
                  <div className="mb-8 flex items-center gap-4">
                    <span aria-hidden className="h-px flex-1 bg-neutral-900/25" />
                    <h3 className="text-center font-serif text-xl text-neutral-900 md:text-2xl">{g.name}</h3>
                    <span aria-hidden className="h-px flex-1 bg-neutral-900/25" />
                  </div>
                )}
                <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-8">
                  {g.items.map((i) => <li key={i.id}><Logo item={i} /></li>)}
                </ul>
              </div>
            ))}
          </div>
          {!compact && <p className="mt-10 text-center text-xs text-neutral-700">Logos belong to their respective organisations and are shown to describe where I have taken part.</p>}
        </div>
      </div>
    </section>
  );
}
