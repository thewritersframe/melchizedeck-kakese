import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Sparkles, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCollection, type ContentItem } from "@/lib/cms";

export const TRUST_ITEMS = [
  { label: "Founder", text: "The Writer's Frame" },
  { label: "Delegate", text: "World Youth Festival 2026, Russia" },
  { label: "Programme", text: "Regional projects approved by the Governor of Yugra" },
  { label: "Shortlisted", text: "Spokesperson, COP31 Children and Youth Pavilion" },
  { label: "Alumnus", text: "Aspire Leaders Program" },
];

const eyebrow = "font-accent text-xs font-medium uppercase tracking-[0.3em] text-gold";
const goldBtn = "inline-flex items-center gap-2 rounded-md bg-gold px-6 py-3 text-sm font-medium text-primary-foreground transition hover:opacity-90";
const textLink = "inline-flex items-center gap-1 text-sm font-medium text-gold underline-offset-4 hover:underline";

function excerpt(item: ContentItem | undefined, max = 180) {
  const t = (item?.body || item?.subtitle || "").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, "") + "…" : t;
}
const find = (items: ContentItem[], q: string) =>
  items.find((i) => i.title?.toLowerCase().includes(q));

export function HeroLinks() {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
      <Button asChild className="h-auto whitespace-normal bg-gold px-5 py-3 text-primary-foreground hover:bg-gold/90"><Link to="/about-mind">Walk through my mind <ArrowRight /></Link></Button>
      <Button asChild variant="outline" className="h-auto whitespace-normal border-cream/50 bg-transparent px-5 py-3 text-cream hover:bg-cream/10 hover:text-cream"><Link to="/contact">Partner with me</Link></Button>
    </div>
  );
}

export function TrustStrip() {
  const { data: saved = [] } = useCollection("highlight");
  const items = saved.length
    ? saved.map((i) => ({ label: typeof i.meta?.label === "string" ? i.meta.label : "", text: i.title }))
    : TRUST_ITEMS;
  return (
    <section aria-label="Highlights" className="home-painted-glass relative z-10 w-full border-t border-cream/20 bg-secondary/30 text-cream backdrop-blur-md">
      <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-3 px-6 py-4 md:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] md:gap-6 md:py-6">
        {items.map((t, n) => (
          <li key={`${t.label}-${n}`} className="min-w-0">
            {t.label && <p className="font-accent text-[0.68rem] font-medium uppercase text-gold">{t.label}</p>}
            <p className="mt-1 break-words font-accent text-sm leading-snug">{t.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Cover({ item }: { item: ContentItem }) {
  const [failed, setFailed] = useState(false);
  if (!item.image_url || failed) return null;
  return (
    <div className="overflow-hidden border-b border-border/60 bg-muted">
      <img src={item.image_url} alt={item.title} loading="lazy" decoding="async" onError={() => setFailed(true)} className="block h-auto w-full" />
    </div>
  );
}

const card = "flex min-w-0 flex-col overflow-hidden rounded-lg border border-border/60 bg-card";

export function StartHere({ books: b0, scripts: s0, blogs: p0 }: { books: ContentItem[]; scripts: ContentItem[]; blogs: ContentItem[] }) {
  const { data: books = [] } = useCollection("book", { initialData: b0 });
  const { data: scripts = [] } = useCollection("script", { initialData: s0 });
  const { data: blogs = [] } = useCollection("blog", { initialData: p0 });
  const book = find(books, "twenty revolutions") ?? books[0];
  const script = find(scripts, "hermano") ?? scripts[0];
  const oasis = blogs.find((post) => post.title.trim().toLowerCase() === "oasis of ayan");

  return (
    <section className="bg-background py-20">
      <div className="mx-auto max-w-6xl px-6">
        <p className={eyebrow}>Start here</p>
        <h2 className="mt-4 font-serif text-3xl text-foreground md:text-4xl">Three ways into the work</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {book && (
            <article className={card}>
              <Cover item={book} />
              <div className="flex flex-1 flex-col p-6">
                <p className={eyebrow}>The book</p>
                <h3 className="mt-3 break-words font-serif text-2xl text-foreground">{book.title}</h3>
                <p className="mt-3 break-words text-sm leading-relaxed text-muted-foreground">{excerpt(book)}</p>
                <Link to="/books" className={`${textLink} mt-auto pt-5`}>See the book <ArrowRight className="h-4 w-4" /></Link>
              </div>
            </article>
          )}
          {script && (
            <article className={card}>
              <Cover item={script} />
              <div className="flex flex-1 flex-col p-6">
                <p className={eyebrow}>The screenplay</p>
                <h3 className="mt-3 break-words font-serif text-2xl text-foreground">{script.title}</h3>
                <p className="mt-3 break-words text-sm leading-relaxed text-muted-foreground">{excerpt(script)}</p>
                <Link to="/scripts/$id" params={{ id: script.slug || script.id }} className={`${textLink} mt-auto pt-5`}>Read the synopsis <ArrowRight className="h-4 w-4" /></Link>
              </div>
            </article>
          )}
          {oasis && <article className={card}>
            <Cover key={oasis.image_url} item={oasis} />
            <div className="flex flex-1 flex-col p-6">
              <p className={eyebrow}>Words to read now</p>
              <h3 className="mt-3 break-words font-serif text-2xl text-foreground">{oasis.title}</h3>
              <p className="mt-3 break-words text-sm leading-relaxed text-muted-foreground">{excerpt(oasis)}</p>
              <Link to="/blog/$slug" params={{ slug: oasis.slug || oasis.id }} className={`${textLink} mt-auto pt-5`}>Read Oasis of Ayan <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </article>}
        </div>
      </div>
    </section>
  );
}

export function MindWalkTeaser() {
  return (
    <section className="bg-background pb-20">
      <div className="mx-auto max-w-6xl px-6">
        <div className="home-mind-teaser grid items-center gap-6 overflow-hidden rounded-lg border border-gold/70 bg-card p-6 md:grid-cols-[1.2fr_1fr] md:p-12">
          <div className="min-w-0">
            <p className={`${eyebrow} flex items-center gap-2`}><Sparkles className="h-4 w-4" /> A little curiosity goes a long way</p>
            <h2 className="mt-4 font-serif text-3xl text-foreground md:text-4xl">Walk through my mind</h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
              Come on in. There are memories around the corner, dreams behind the next door, and a few ideas still finding their feet. Where will your curiosity take you?
            </p>
            <Button asChild className="mt-6 h-auto bg-gold px-6 py-3 text-primary-foreground hover:bg-gold/90"><Link to="/about-mind"><Compass /> Start the walk <ArrowRight /></Link></Button>
          </div>
          <svg viewBox="0 0 360 240" className="home-mind-trail mx-auto w-full max-w-sm text-gold" aria-hidden="true" fill="none">
            <path className="mind-trail-line" d="M10 205 C95 205 125 125 80 130 S70 210 180 170 S190 72 292 85" stroke="currentColor" strokeWidth="3" strokeDasharray="5 8" strokeLinecap="round" />
            <g className="mind-door" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"><path d="M268 110 V38 Q292 10 316 38 V110 Z" /><path d="M268 110 L297 120 V44 L268 38" fill="var(--color-secondary)" /><circle cx="288" cy="78" r="2" fill="currentColor" /></g>
            <g className="mind-trail-star" stroke="currentColor" strokeWidth="2"><path d="M198 28 V48 M188 38 H208 M47 65 V81 M39 73 H55 M325 151 V171 M315 161 H335" /></g>
            <g className="mind-trail-van" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"><path d="M120 164 V141 Q120 136 126 136 H159 L174 150 V164 Z" fill="var(--color-card)" /><path d="M149 137 V151 H173 M128 144 H140" /><circle cx="133" cy="166" r="6" fill="var(--color-card)" /><circle cx="161" cy="166" r="6" fill="var(--color-card)" /></g>
          </svg>
        </div>
      </div>
    </section>
  );
}

export function PartnerBand() {
  return (
    <section className="border-t border-border/60 bg-background py-20">
      <div className="mx-auto max-w-4xl px-6 text-center">
        <p className={eyebrow}>Partner, invite or nominate</p>
        <h2 className="mt-4 font-serif text-3xl text-foreground md:text-4xl">Looking for a young writer and community builder?</h2>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          For scholarships, fellowships, panels, festivals and youth programmes: see the projects, then get in touch.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/projects" className="inline-flex rounded-md border border-border px-6 py-3 text-sm text-foreground transition hover:bg-muted">See projects</Link>
          <Link to="/contact" className={goldBtn}>Get in touch <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </section>
  );
}
