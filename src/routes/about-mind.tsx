import { createFileRoute, Link, ClientOnly } from "@tanstack/react-router";
import { Component, type ReactNode } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageHead } from "@/lib/seo";
import { mindQueryOptions, useMindContent, buildMindContent, type MindContent } from "@/lib/mind";
import { AboutSwitch } from "@/components/mind/AboutSwitch";
import { MindCheckpoint } from "@/components/site/MindCheckpoint";


export const Route = createFileRoute("/about-mind")({
  loader: ({ context }) => context.queryClient.ensureQueryData(mindQueryOptions).catch(() => null),
  head: () => pageHead({
    path: "/about-mind",
    title: "Journey Through My Mind | Melchizedeck Kakese",
    description: "Walk through the rooms of Melchizedeck Kakese's mind: memories, people he loves, faith, ambitions, goals and ideas still forming.",
  }),
  component: AboutMind,
});

function AboutMind() {
  const { data } = useMindContent();
  const c: MindContent = data ?? buildMindContent([]);
  return (
    <SiteLayout>
      <section className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="mb-3 flex justify-end"><AboutSwitch current="mind" /></div>
        <ClientOnly fallback={<Loading />}>
          <Boundary fallback={<TextVersion c={c} />}>
            <MindCheckpoint fallbackText={<TextVersion c={c} />}>
              {(Walk) => <Walk content={c} />}
            </MindCheckpoint>
          </Boundary>
        </ClientOnly>
      </section>
    </SiteLayout>
  );
}

function Loading() {
  return <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground"><span className="animate-pulse">Approaching the mind border…</span></div>;
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** Shown if the 3D walk cannot load at all. */
function TextVersion({ c }: { c: MindContent }) {
  return (
    <div className="mx-auto max-w-3xl py-6">
      <h1 className="font-serif text-3xl text-cream sm:text-5xl">{c.text.name}</h1>
      <p className="mt-4 text-base text-muted-foreground">{c.text.bio}</p>
      {(["left", "right"] as const).map((side) => (
        <section key={side} className="mt-10">
          <h2 className="text-sm uppercase tracking-[0.2em] text-gold">{side === "left" ? c.text.leftHeading : c.text.rightHeading}</h2>
          {c.rooms.filter((r) => r.side === side).map((r) => (
            <article key={r.key} className="mt-6">
              <h3 className="font-serif text-2xl text-cream">{r.code} · {r.name}</h3>
              <p className="text-sm text-muted-foreground">{r.place}</p>
              <p className="mt-2 text-[15px]">{r.text}</p>
              <p className="mt-2 border-l-2 border-gold pl-3 font-serif text-[15px] italic">{r.meaning}</p>
              {r.photos.map((p, i) => p.caption ? <p key={i} className="mt-1 text-sm text-muted-foreground">{p.caption}</p> : null)}
            </article>
          ))}
        </section>
      ))}
      <section className="mt-10">
        <h2 className="text-sm uppercase tracking-[0.2em] text-gold">{c.text.binsHeading}</h2>
        {c.bins.map((b) => (
          <div key={b.key} className="mt-5">
            <h3 className="font-serif text-xl text-cream">{b.title}</h3>
            <ul className="mt-1 space-y-1">{b.items.map((it, i) => <li key={i}><span className="font-serif">{it.title}</span>: <span className="text-muted-foreground">{it.description}</span></li>)}</ul>
          </div>
        ))}
      </section>
      <section className="mt-10">
        <h2 className="text-sm uppercase tracking-[0.2em] text-gold">{c.text.contactHeading}</h2>
        <p className="mt-2"><a className="text-gold underline" href={`mailto:${c.end.email}`}>{c.end.email}</a></p>
        <p className="text-muted-foreground">{c.end.social}</p>
        <p className="mt-2">{c.text.contact} <Link to="/contact" className="text-gold underline">{c.end.contactLink}</Link></p>
      </section>
    </div>
  );
}
