import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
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
    <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
      <Link to="/about-mind" className="text-white/85 underline-offset-4 hover:text-gold hover:underline">Walk through my mind</Link>
      <Link to="/contact" className="text-white/85 underline-offset-4 hover:text-gold hover:underline">Partner with me</Link>
    </div>
  );
}

export function TrustStrip() {
  return (
    <section aria-label="Highlights" className="border-y border-border/60 bg-card/60">
      <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-6 px-6 py-8 md:grid-cols-5">
        {TRUST_ITEMS.map((t) => (
          <li key={t.label} className="min-w-0">
            <p className="font-accent text-[0.68rem] font-medium uppercase tracking-[0.2em] text-gold">{t.label}</p>
            <p className="mt-1 break-words text-sm leading-snug text-foreground">{t.text}</p>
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
  const picks: ContentItem[] = [];
  for (const q of ["poem", "oasis of ayan"]) {
    const m = find(blogs, q);
    if (m && !picks.includes(m)) picks.push(m);
  }
  for (const p of blogs) { if (picks.length >= 2) break; if (!picks.includes(p)) picks.push(p); }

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
          <article className={`${card} p-6`}>
            <p className={eyebrow}>Words to read now</p>
            <ul className="mt-4 space-y-5">
              {picks.map((p) => (
                <li key={p.id} className="min-w-0">
                  <Link to="/blog" hash={p.slug ?? p.id} className="break-words font-serif text-xl text-foreground hover:text-gold">{p.title}</Link>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{excerpt(p, 120)}</p>
                </li>
              ))}
            </ul>
            <Link to="/blog" className={`${textLink} mt-auto pt-6`}>All writing <ArrowRight className="h-4 w-4" /></Link>
          </article>
        </div>
      </div>
    </section>
  );
}

export function MindWalkTeaser() {
  return (
    <section className="bg-background pb-20">
      <div className="mx-auto max-w-6xl px-6">
        <div className="rounded-2xl border border-gold/70 bg-card p-8 md:p-12">
          <p className={eyebrow}>Interactive</p>
          <h2 className="mt-4 font-serif text-3xl text-foreground md:text-4xl">Walk through my mind</h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
            A 3D corridor of rooms on memories, people, ambitions and the habits I am putting down. A different way to meet the writer.
          </p>
          <Link to="/about-mind" className={`${goldBtn} mt-8`}>Start the walk <ArrowRight className="h-4 w-4" /></Link>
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
