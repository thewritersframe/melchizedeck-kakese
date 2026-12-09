import { Link } from "@tanstack/react-router";
import { ArrowRight, Compass, Smartphone } from "lucide-react";
import { useSection } from "@/lib/cms";
import { MIND_ROOMS } from "@/lib/mind";
import { BEAM_DEPTHS, DUST, FLOOR_DEPTHS, FLOOR_LINES_X, corridorDoors } from "@/lib/mind-corridor";

type Teaser = { eyebrow?: string; title?: string; body?: string; button?: string; meta?: string };

const LEFT = ["Memories", "People I love", "Hobbies"];
const RIGHT = ["The world", "Ambitions", "Goals"];

const CSS = `
.mct-door { animation: mct-glow 4.5s ease-in-out infinite; }
.mct-end { animation: mct-end 6s ease-in-out infinite; transform-origin: 200px 150px; }
.mct-dust { animation: mct-float 7s ease-in-out infinite; }
.mct-scene { animation: mct-drift 14s ease-in-out infinite alternate; transform-origin: 200px 150px; }
@keyframes mct-glow { 0%, 100% { opacity: .25; } 50% { opacity: .75; } }
@keyframes mct-end { 0%, 100% { opacity: .85; } 50% { opacity: 1; } }
@keyframes mct-float { 0%, 100% { transform: translateY(0); opacity: .15; } 50% { transform: translateY(-9px); opacity: .7; } }
@keyframes mct-drift { from { transform: scale(1); } to { transform: scale(1.07); } }
@media (prefers-reduced-motion: reduce) { .mct-door, .mct-end, .mct-dust, .mct-scene { animation: none !important; } .mct-door { opacity: .5; } }
`;

export function MindCorridorTeaser() {
  const { data } = useSection<Teaser>("home", "mind_teaser");
  const c = data?.content ?? {};
  const eyebrow = c.eyebrow || "A little curiosity goes a long way";
  const title = c.title || "Walk through my mind";
  const body = c.body || "Come on in. There are memories around the corner, dreams behind the next door, and a few ideas still finding their feet. Where will your curiosity take you?";
  const button = c.button || "Step inside";
  const meta = c.meta || `${MIND_ROOMS.length} rooms · about 3 minutes · best on your phone`;
  const doors = corridorDoors(LEFT, RIGHT);

  return (
    <section aria-labelledby="mind-teaser-title" className="bg-background pb-20">
      <style>{CSS}</style>
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid items-center gap-8 overflow-hidden rounded-2xl border border-gold/50 bg-card p-6 md:grid-cols-[1fr_1.05fr] md:p-10">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-accent text-xs font-medium uppercase tracking-[0.3em] text-gold"><Compass className="h-4 w-4" />{eyebrow}</p>
            <h2 id="mind-teaser-title" className="mt-4 font-serif text-3xl text-foreground md:text-5xl">{title}</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">{body}</p>
            <p className="mt-5 flex items-center gap-2 text-sm text-foreground/80"><Smartphone className="h-4 w-4 text-gold" aria-hidden />{meta}</p>
            <Link to="/about-mind" className="mt-6 inline-flex items-center gap-2 rounded-md bg-gold px-7 py-3.5 text-sm font-medium text-primary-foreground transition hover:opacity-90">{button}<ArrowRight className="h-4 w-4" /></Link>
          </div>

          <Link to="/about-mind" aria-label="Step inside the corridor" className="group block overflow-hidden rounded-xl border border-gold/30 bg-[#0d0906] shadow-2xl shadow-black/40">
            <svg viewBox="0 0 400 320" className="block h-auto w-full" role="img" aria-label="A glowing corridor with warm doors on the left and cool doors on the right">
              <defs>
                <linearGradient id="mct-lw" x1="0" x2="1"><stop offset="0" stopColor="#3a2713" /><stop offset="1" stopColor="#150e07" /></linearGradient>
                <linearGradient id="mct-rw" x1="1" x2="0"><stop offset="0" stopColor="#18262f" /><stop offset="1" stopColor="#0a1117" /></linearGradient>
                <linearGradient id="mct-fl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#2b2013" /><stop offset="1" stopColor="#100b07" /></linearGradient>
                <linearGradient id="mct-ce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a0705" /><stop offset="1" stopColor="#1b130b" /></linearGradient>
                <radialGradient id="mct-light" cx="50%" cy="55%" r="60%"><stop offset="0" stopColor="#fff6dc" /><stop offset=".45" stopColor="#ffd98a" /><stop offset="1" stopColor="#c8842a" /></radialGradient>
                <linearGradient id="mct-cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd98a" stopOpacity=".5" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></linearGradient>
                <clipPath id="mct-floor"><polygon points="0,320 400,320 230,185 170,185" /></clipPath>
                <clipPath id="mct-ceiling"><polygon points="0,0 400,0 230,120 170,120" /></clipPath>
              </defs>
              <g className="mct-scene">
                <polygon points="0,0 400,0 230,120 170,120" fill="url(#mct-ce)" />
                <polygon points="0,320 400,320 230,185 170,185" fill="url(#mct-fl)" />
                <polygon points="0,0 170,120 170,185 0,320" fill="url(#mct-lw)" />
                <polygon points="400,0 230,120 230,185 400,320" fill="url(#mct-rw)" />
                <rect className="mct-end" x="170" y="120" width="60" height="65" fill="url(#mct-light)" />
                <g clipPath="url(#mct-ceiling)" stroke="#6b4a24" strokeWidth="3" opacity=".8">
                  {BEAM_DEPTHS.map((y) => <line key={y} x1="0" y1={y} x2="400" y2={y} />)}
                </g>
                <g clipPath="url(#mct-floor)" stroke="#d9a441" strokeOpacity=".16" strokeWidth="1">
                  {FLOOR_LINES_X.map((x) => <line key={x} x1="200" y1="150" x2={x} y2="320" />)}
                  {FLOOR_DEPTHS.map((y) => <line key={y} x1="0" y1={y} x2="400" y2={y} />)}
                </g>
                <polygon points="170,185 230,185 320,320 80,320" fill="url(#mct-cone)" />
                {doors.map((d, i) => {
                  const warm = d.side === "left", col = warm ? "#e0a02a" : "#7fa3b5";
                  return (
                    <g key={i}>
                      <polygon points={d.pts} fill="#0c0805" stroke={col} strokeWidth="1.4" strokeLinejoin="round" />
                      <polygon className="mct-door" points={d.pts} fill={col} style={{ animationDelay: `${d.delay}s` }} />
                      {d.knob && <circle cx={d.knob[0]} cy={d.knob[1]} r={Math.max(0.8, d.fs / 9)} fill={warm ? "#ffe2a3" : "#d8ecf5"} />}
                      {d.label && <text x={d.lx} y={d.ly} textAnchor="middle" fontSize={d.fs} fill={warm ? "#ffe2a3" : "#d8ecf5"} fontFamily="Georgia, serif" style={{ paintOrder: "stroke" }} stroke="#0c0805" strokeWidth="2.5">{d.label}</text>}
                    </g>
                  );
                })}
                {DUST.map(([x, y, delay], i) => <circle key={i} className="mct-dust" cx={x} cy={y} r="1.4" fill="#ffe2a3" style={{ animationDelay: `${delay}s` }} />)}
              </g>
            </svg>
            <p className="border-t border-gold/20 px-4 py-2.5 text-center font-accent text-xs uppercase tracking-[0.25em] text-gold transition group-hover:text-foreground">Tap to walk in</p>
          </Link>
        </div>
      </div>
    </section>
  );
}
