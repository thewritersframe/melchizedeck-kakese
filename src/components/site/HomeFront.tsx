import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Clapperboard, Compass, Handshake, PenLine } from "lucide-react";
import { useCollection, type ContentItem } from "@/lib/cms";

/* Edit the words here. These are shown near the top of the home page. */
const TRUST: { label: string; text: string }[] = [
  { label: "Founder", text: "The Writer's Frame" },
  { label: "Delegate", text: "World Youth Festival 2026, Russia" },
  { label: "Programme", text: "Regional projects approved by the Governor of Yugra" },
  { label: "Shortlisted", text: "Spokesperson, COP31 Children and Youth Pavilion" },
  { label: "Alumnus", text: "Aspire Leaders Program" },
];

export function TrustStrip() {
  return (
    <section aria-label="Background and trust" className="border-y border-border/50 bg-card/50">
      <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-5 px-6 py-7 md:grid-cols-5">
        {TRUST.map((t) => (
          <li key={t.label} className="min-w-0">
            <p className="font-accent text-[11px] uppercase tracking-[0.25em] text-gold">{t.label}</p>
            <p className="mt-1 break-words text-sm leading-snug text-foreground/90">{t.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const find = (items: ContentItem[], ...needles: string[]) =>
  items.find((i) => needles.some((n) => (i.title || "").toLowerCase().includes(n)));

function snippet(item?: ContentItem, max = 150) {
  const text = (item?.subtitle || item?.body || "").trim();
  return text.length > max ? text.slice(0, max).replace(/\s+\S*$/, "") + "…" : text;
}

function Cover({ item }: { item?: ContentItem }) {
  return (
    <div className="flex aspect-[4/3] items-center justify-center overflow-hidden border-b border-border/60 bg-muted">
      {item?.image_url ? (
        <img src={item.image_url} alt={item.title} loading="lazy" decoding="async" className="h-full w-full object-contain" />
      ) : (
        <span className="p-6 text-center font-serif text-xl text-muted-foreground">{item?.title}</span>
      )}
    </div>
  );
}

export function StartHere({ books, scripts, blogs }: { books: ContentItem[]; scripts: ContentItem[]; blogs: ContentItem[] }) {
  const { data: bookItems = [] } = useCollection("book", { initialData: books });
  const { data: scriptItems = [] } = useCollection("script", { initialData: scripts });
  const { data: blogItems = [] } = useCollection("blog", { initialData: blogs });
  const book = find(bookItems, "twenty revolutions") ?? bookItems[0];
  const script = find(scriptItems, "hermano") ?? scriptItems[0];
  const poem = find(blogItems, "poem");
  const oasis = find(blogItems, "oasis of ayan");
  const picks = [poem, oasis].filter((x): x is ContentItem => !!x);
  const reads = picks.length ? picks : blogItems.slice(0, 2);
  if (!book && !script && !reads.length) return null;
  return (
    <section aria-labelledby="start-here-title" className="bg-background py-20">
      <div className="mx-auto max-w-6xl px-6">
        <p className="font-accent text-xs uppercase tracking-[0.3em] text-gold">Start here</p>
        <h2 id="start-here-title" className="mt-3 max-w-3xl font-serif text-4xl text-foreground md:text-5xl">Three ways into the work</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {book && (
            <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border/60 bg-card">
              <Cover item={book} />
              <div className="flex flex-1 flex-col p-6">
                <p className="flex items-center gap-2 font-accent text-xs uppercase text-gold"><BookOpen className="h-4 w-4" />The book</p>
                <h3 className="mt-3 break-words font-serif text-2xl text-foreground">{book.title}</h3>
                {snippet(book) && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{snippet(book)}</p>}
                <Link to="/books" className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-medium text-gold hover:underline">See the book<ArrowRight className="h-4 w-4" /></Link>
              </div>
            </article>
          )}
          {script && (
            <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border/60 bg-card">
              <Cover item={script} />
              <div className="flex flex-1 flex-col p-6">
                <p className="flex items-center gap-2 font-accent text-xs uppercase text-gold"><Clapperboard className="h-4 w-4" />The screenplay</p>
                <h3 className="mt-3 break-words font-serif text-2xl text-foreground">{script.title}</h3>
                {snippet(script) && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{snippet(script)}</p>}
                <Link to="/scripts/$id" params={{ id: script.slug || script.id }} className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-medium text-gold hover:underline">Read the synopsis<ArrowRight className="h-4 w-4" /></Link>
              </div>
            </article>
          )}
          {reads.length > 0 && (
            <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border/60 bg-card">
              <div className="flex aspect-[4/3] items-center justify-center border-b border-border/60 bg-muted p-6 text-center">
                <PenLine className="h-10 w-10 text-gold/70" aria-hidden />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <p className="flex items-center gap-2 font-accent text-xs uppercase text-gold"><PenLine className="h-4 w-4" />Words to read now</p>
                <ul className="mt-3 space-y-4">
                  {reads.map((r) => (
                    <li key={r.id}>
                      <Link to="/blog" hash={r.slug ?? r.id} className="font-serif text-2xl text-foreground hover:text-gold">{r.title}</Link>
                      {snippet(r, 110) && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{snippet(r, 110)}</p>}
                    </li>
                  ))}
                </ul>
                <Link to="/blog" className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-medium text-gold hover:underline">All writing<ArrowRight className="h-4 w-4" /></Link>
              </div>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}

export function MindTeaser() {
  return (
    <section className="border-t border-border/40 bg-background py-16">
      <div className="mx-auto max-w-4xl px-6">
        <div className="flex flex-col items-start gap-6 rounded-2xl border border-gold/30 bg-card p-8 md:flex-row md:items-center md:justify-between md:p-10">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-accent text-xs uppercase tracking-[0.3em] text-gold"><Compass className="h-4 w-4" />Interactive</p>
            <h2 className="mt-3 font-serif text-3xl text-foreground md:text-4xl">Walk through my mind</h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">A 3D corridor of rooms on memories, people, ambitions and the habits I am putting down. A different way to meet the writer.</p>
          </div>
          <Link to="/about-mind" className="inline-flex shrink-0 items-center gap-2 rounded-md bg-gold px-6 py-3 text-sm font-medium text-primary-foreground transition hover:opacity-90">Start the walk<ArrowRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </section>
  );
}

export function PartnerBand() {
  return (
    <section aria-labelledby="partner-title" className="border-t border-border/40 bg-card/50 py-16">
      <div className="mx-auto flex max-w-4xl flex-col items-start gap-6 px-6 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-accent text-xs uppercase tracking-[0.3em] text-gold"><Handshake className="h-4 w-4" />Partner, invite or nominate</p>
          <h2 id="partner-title" className="mt-3 font-serif text-3xl text-foreground">Looking for a young writer and community builder?</h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">For scholarships, fellowships, panels, festivals and youth programmes: see the projects, then get in touch.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link to="/projects" className="rounded-md border border-border px-5 py-2.5 text-sm text-foreground transition hover:bg-muted">See projects</Link>
          <Link to="/contact" className="inline-flex items-center gap-2 rounded-md bg-gold px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90">Get in touch<ArrowRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </section>
  );
}
