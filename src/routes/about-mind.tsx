import { createFileRoute, Link } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { Component, type ReactNode, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageHead } from "@/lib/seo";
import { mindQueryOptions, useMindContent, buildMindContent, type MindContent } from "@/lib/mind";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, DoorOpen, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { AboutSwitch } from "@/components/mind/AboutSwitch";
import type { MindInput } from "@/components/mind/MindScene";

const MindScene = lazy(() => import("@/components/mind/MindScene"));
const VISITED_KEY = "mk_mind_visited";

export const Route = createFileRoute("/about-mind")({
  loader: ({ context }) => context.queryClient.ensureQueryData(mindQueryOptions).catch(() => null),
  head: () => pageHead({
    path: "/about-mind",
    title: "Journey Through My Mind | Melchizedeck Kakese",
    description: "Walk through the rooms of Melchizedeck Kakese's mind: memories, people he loves, faith, ambitions, goals and ideas still forming.",
  }),
  component: AboutMind,
});

type Mode = "intro" | "walk" | "steps" | "text" | "closing";

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}

function useAmbient(muted: boolean, paused: boolean) {
  const ctx = useRef<{ ac: AudioContext; gain: GainNode } | null>(null);
  useEffect(() => {
    const on = !muted && !paused;
    if (on && !ctx.current) {
      const ac = new AudioContext();
      const gain = ac.createGain();
      gain.gain.value = 0;
      gain.connect(ac.destination);
      [110, 164.8, 220].forEach((f, i) => {
        const o = ac.createOscillator();
        o.type = "sine";
        o.frequency.value = f;
        const g = ac.createGain();
        g.gain.value = 0.12 / (i + 1);
        o.connect(g).connect(gain);
        o.start();
      });
      ctx.current = { ac, gain };
    }
    if (ctx.current) ctx.current.gain.gain.setTargetAtTime(on ? 0.15 : 0, ctx.current.ac.currentTime, 0.4);
  }, [muted, paused]);
  useEffect(() => () => { void ctx.current?.ac.close(); }, []);
}

function AboutMind() {
  const { data } = useMindContent();
  const content: MindContent = data ?? buildMindContent([]);
  const rooms = content.rooms;
  const [mode, setMode] = useState<Mode>("intro");
  const [webgl, setWebgl] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [near, setNear] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [resetToken, setResetToken] = useState(0);
  const [ready, setReady] = useState(false);
  const input = useRef<MindInput>({ forward: 0, turn: 0, lookDrag: 0 });

  useEffect(() => {
    setWebgl(hasWebGL());
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    try { setVisited(new Set(JSON.parse(localStorage.getItem(VISITED_KEY) ?? "[]") as string[])); } catch { /* ignore */ }
  }, []);

  useAmbient(muted, paused || mode !== "walk");

  const markVisited = useCallback((key: string) => {
    setVisited((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev).add(key);
      try { localStorage.setItem(VISITED_KEY, JSON.stringify([...next])); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const openRoom = useCallback((i: number) => {
    const r = rooms[i];
    if (!r) return;
    setOpenIdx(i);
    markVisited(r.key);
  }, [rooms, markVisited]);

  const start = () => setMode(reduced || !webgl ? (webgl ? "steps" : "text") : "walk");
  const restart = () => {
    setVisited(new Set());
    try { localStorage.removeItem(VISITED_KEY); } catch { /* ignore */ }
    setStep(0); setOpenIdx(null); setResetToken((t) => t + 1); setPaused(false); setMode("intro");
  };

  // Keyboard controls (walk mode)
  useEffect(() => {
    if (mode !== "walk") return;
    const keys = new Set<string>();
    const apply = () => {
      input.current.forward = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
      input.current.turn = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
    };
    const down = (e: KeyboardEvent) => {
      if (openIdx !== null || (e.target as HTMLElement)?.closest?.("input,textarea")) return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) { e.preventDefault(); keys.add(k); apply(); }
      if (k === "enter" && near !== null && !(e.target as HTMLElement)?.closest?.("button,a")) { e.preventDefault(); openRoom(near); }
    };
    const up = (e: KeyboardEvent) => { keys.delete(e.key.toLowerCase()); apply(); };
    const blur = () => { keys.clear(); apply(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); blur(); };
  }, [mode, near, openIdx, openRoom]);

  // Drag / swipe to look
  const drag = useRef<number | null>(null);
  const onPointerDown = (e: React.PointerEvent) => { drag.current = e.clientX; };
  const onPointerMove = (e: React.PointerEvent) => {
    if (drag.current === null) return;
    input.current.lookDrag += (drag.current - e.clientX) * 0.005;
    drag.current = e.clientX;
  };
  const endDrag = () => { drag.current = null; };

  const hold = (field: "forward" | "turn", value: number) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); input.current[field] = value; },
    onPointerUp: () => { input.current[field] = 0; },
    onPointerLeave: () => { input.current[field] = 0; },
    onPointerCancel: () => { input.current[field] = 0; },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const allVisited = rooms.every((r) => visited.has(r.key));
  const sceneRooms = useMemo(() => rooms.map((r) => ({ key: r.key, side: r.side })), [rooms]);
  const current = openIdx !== null ? rooms[openIdx] : null;

  return (
    <SiteLayout>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-serif text-3xl text-cream sm:text-5xl">{content.intro.title}</h1>
          <AboutSwitch current="mind" />
        </div>

        {mode === "intro" && (
          <div className="rounded-xl border border-gold/30 bg-card/70 p-8 text-center sm:p-14">
            <p className="text-xs uppercase tracking-[0.3em] text-gold">Roots · Reach</p>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">{content.intro.body}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button size="lg" onClick={start}>{content.intro.button}</Button>
              <Button size="lg" variant="outline" onClick={() => setMode("text")}><BookOpen /> Read as text</Button>
            </div>
            <p className="mt-6 text-sm text-muted-foreground">
              {!webgl ? "Your device can't show 3D, so the journey opens as a simple list." :
                reduced ? "Calm mode is on because your device prefers reduced motion." :
                "Walk with W A S D or the arrow keys, drag to look around, and press Enter or tap a glowing room to open it."}
            </p>
            {webgl && (
              <div className="mt-3 flex justify-center gap-2 text-sm">
                <button className="text-gold underline-offset-4 hover:underline" onClick={() => setReduced((r) => !r)}>
                  {reduced ? "Use the 3D walk instead" : "Prefer a calm step-by-step mode"}
                </button>
              </div>
            )}
          </div>
        )}

        {(mode === "walk" || mode === "steps") && (
          <Controls paused={paused} muted={muted} onPause={() => setPaused((p) => !p)} onMute={() => setMuted((m) => !m)} onRestart={restart} onText={() => setMode("text")} showPause={mode === "walk"} />
        )}

        {mode === "walk" && (
          <div className="relative overflow-hidden rounded-xl border border-gold/30 bg-background" style={{ height: "min(70vh, 640px)" }}>
            <div
              className="absolute inset-0 touch-none"
              data-scene-ready={ready ? "true" : undefined}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerLeave={endDrag} onPointerCancel={endDrag}
            >
              <ClientOnly fallback={<SceneLoading />}>
                <Suspense fallback={<SceneLoading />}>
                  <SceneBoundary onFail={() => setMode("text")}>
                    <MindScene rooms={sceneRooms} visited={visited} paused={paused || openIdx !== null} input={input} resetToken={resetToken}
                      onNear={setNear} onOpen={openRoom} onReady={() => setReady(true)} />
                  </SceneBoundary>
                </Suspense>
              </ClientOnly>
            </div>
            <MiniMap rooms={rooms} visited={visited} near={near} onPick={openRoom} />
            {near !== null && rooms[near] && openIdx === null && (
              <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center px-4">
                <div className="pointer-events-auto rounded-full border border-gold/50 bg-background/85 px-4 py-2 text-sm text-cream shadow">
                  {rooms[near].side === "left" ? "Roots" : "Reach"}: <strong>{rooms[near].title}</strong>
                  <Button size="sm" className="ml-3 h-8" onClick={() => openRoom(near)}><DoorOpen /> Enter</Button>
                </div>
              </div>
            )}
            <div className="absolute bottom-3 right-3 grid grid-cols-3 gap-2 select-none" aria-label="Movement controls">
              <span />
              <TouchBtn label="Walk forward" {...hold("forward", 1)}><ArrowUp /></TouchBtn>
              <span />
              <TouchBtn label="Turn left" {...hold("turn", -1)}><ArrowLeft /></TouchBtn>
              <TouchBtn label="Walk back" {...hold("forward", -1)}><ArrowDown /></TouchBtn>
              <TouchBtn label="Turn right" {...hold("turn", 1)}><ArrowRight /></TouchBtn>
            </div>
            {allVisited && (
              <div className="absolute bottom-3 left-3">
                <Button onClick={() => setMode("closing")}>Finish the journey</Button>
              </div>
            )}
          </div>
        )}

        {mode === "steps" && rooms[step] && (
          <div className="rounded-xl border border-gold/30 bg-card/70 p-6 sm:p-10">
            <p className="text-xs uppercase tracking-[0.3em] text-gold">Room {step + 1} of {rooms.length} · {rooms[step].side === "left" ? "Roots" : "Reach"}</p>
            <RoomBody room={rooms[step]} headingLevel="h2" />
            <div className="mt-8 flex flex-wrap justify-between gap-3">
              <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}><ArrowLeft /> Previous room</Button>
              {step < rooms.length - 1 ? (
                <Button onClick={() => { markVisited(rooms[step]!.key); setStep((s) => s + 1); }}>Next room <ArrowRight /></Button>
              ) : (
                <Button onClick={() => { markVisited(rooms[step]!.key); setMode("closing"); }}>Finish the journey</Button>
              )}
            </div>
            <ProgressDots rooms={rooms} visited={visited} current={step} onPick={setStep} />
          </div>
        )}

        {mode === "text" && (
          <div className="rounded-xl border border-gold/30 bg-card/70 p-6 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl text-cream">All rooms</h2>
              <Button variant="outline" onClick={restart}><RotateCcw /> Back to start</Button>
            </div>
            {(["left", "right"] as const).map((side) => (
              <section key={side} className="mt-8">
                <h3 className="text-xs uppercase tracking-[0.3em] text-gold">{side === "left" ? "Left hemisphere · Roots" : "Right hemisphere · Reach"}</h3>
                <ol className="mt-4 space-y-8">
                  {rooms.filter((r) => r.side === side).map((r) => (
                    <li key={r.key}><RoomBody room={r} headingLevel="h4" /></li>
                  ))}
                </ol>
              </section>
            ))}
            <p className="mt-10 text-muted-foreground">{content.closing.body}</p>
          </div>
        )}

        {mode === "closing" && (
          <div className="rounded-xl border border-gold/30 bg-card/70 p-8 text-center sm:p-14">
            <h2 className="font-serif text-3xl text-cream">{content.closing.title}</h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">{content.closing.body}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild><Link to="/">Back to the main site</Link></Button>
              <Button asChild variant="outline"><Link to="/about">Classic About</Link></Button>
              <Button variant="ghost" onClick={restart}><RotateCcw /> Restart</Button>
            </div>
          </div>
        )}
      </section>

      <Dialog open={current !== null} onOpenChange={(o) => !o && setOpenIdx(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto border-gold/40">
          {current && (
            <>
              <DialogHeader>
                <p className="text-xs uppercase tracking-[0.3em] text-gold">{current.side === "left" ? "Roots" : "Reach"}</p>
                <DialogTitle className="font-serif text-2xl text-cream">{current.title}</DialogTitle>
                <DialogDescription className="whitespace-pre-line text-base text-muted-foreground">{current.body}</DialogDescription>
              </DialogHeader>
              <Photos room={current} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </SiteLayout>
  );
}

class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function SceneLoading() {
  return <div className="flex h-full items-center justify-center text-sm text-muted-foreground"><span className="animate-pulse">Opening the mind…</span></div>;
}

function TouchBtn({ label, children, ...rest }: { label: string; children: ReactNode } & React.HTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} {...rest}
      className="flex h-14 w-14 items-center justify-center rounded-full border border-gold/50 bg-background/80 text-gold active:bg-gold active:text-primary-foreground [&_svg]:size-6">
      {children}
    </button>
  );
}

function Controls({ paused, muted, onPause, onMute, onRestart, onText, showPause }: { paused: boolean; muted: boolean; onPause: () => void; onMute: () => void; onRestart: () => void; onText: () => void; showPause: boolean }) {
  return (
    <div className="mb-3 flex flex-wrap gap-2">
      {showPause && <Button size="sm" variant="outline" onClick={onPause} aria-pressed={paused}>{paused ? <Play /> : <Pause />} {paused ? "Resume" : "Pause"}</Button>}
      <Button size="sm" variant="outline" onClick={onMute} aria-pressed={!muted}>{muted ? <VolumeX /> : <Volume2 />} {muted ? "Sound off" : "Sound on"}</Button>
      <Button size="sm" variant="outline" onClick={onRestart}><RotateCcw /> Restart</Button>
      <Button size="sm" variant="ghost" onClick={onText}><BookOpen /> Text version</Button>
    </div>
  );
}

function MiniMap({ rooms, visited, near, onPick }: { rooms: MindContent["rooms"]; visited: Set<string>; near: number | null; onPick: (i: number) => void }) {
  const count = rooms.filter((r) => visited.has(r.key)).length;
  return (
    <div className="absolute left-3 top-3 rounded-lg border border-gold/40 bg-background/85 p-2 text-xs text-muted-foreground" aria-label="Journey map">
      <p className="mb-1 text-center">{count}/{rooms.length} rooms</p>
      <div className="grid grid-cols-[auto_4px_auto] gap-x-2 gap-y-1">
        {Array.from({ length: Math.ceil(rooms.length / 2) }, (_, row) => (
          [rooms[row * 2], null, rooms[row * 2 + 1]].map((r, col) => {
            if (col === 1) return <span key={`c${row}`} className="block w-1 rounded bg-gold/40" />;
            if (!r) return <span key={`e${row}${col}`} />;
            const i = rooms.indexOf(r);
            const v = visited.has(r.key);
            return (
              <button key={r.key} type="button" onClick={() => onPick(i)} title={r.title} aria-label={`${r.title}${v ? " (visited)" : ""}`}
                className={`h-4 w-4 rounded-full border border-gold ${v ? "bg-gold" : "bg-transparent"} ${near === i ? "ring-2 ring-cream" : ""}`} />
            );
          })
        ))}
      </div>
    </div>
  );
}

function ProgressDots({ rooms, visited, current, onPick }: { rooms: MindContent["rooms"]; visited: Set<string>; current: number; onPick: (i: number) => void }) {
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-2" aria-label="Rooms">
      {rooms.map((r, i) => (
        <button key={r.key} type="button" onClick={() => onPick(i)} aria-label={r.title} aria-current={i === current ? "step" : undefined}
          className={`h-3 w-3 rounded-full border border-gold ${visited.has(r.key) || i === current ? "bg-gold" : ""} ${i === current ? "ring-2 ring-cream" : ""}`} />
      ))}
    </div>
  );
}

function Photos({ room }: { room: MindContent["rooms"][number] }) {
  if (!room.photos.length) return null;
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {room.photos.map((p, i) => (
        <figure key={i} className="overflow-hidden rounded-md border border-border/60">
          <img src={p.url} alt={p.caption || room.title} loading="lazy" decoding="async" className="h-auto w-full" />
          {p.caption && <figcaption className="p-2 text-xs text-muted-foreground">{p.caption}</figcaption>}
        </figure>
      ))}
    </div>
  );
}

function RoomBody({ room, headingLevel }: { room: MindContent["rooms"][number]; headingLevel: "h2" | "h4" }) {
  const H = headingLevel;
  return (
    <div>
      <H className="mt-2 font-serif text-2xl text-cream">{room.title}</H>
      <p className="mt-3 whitespace-pre-line text-lg text-muted-foreground">{room.body}</p>
      <Photos room={room} />
    </div>
  );
}
