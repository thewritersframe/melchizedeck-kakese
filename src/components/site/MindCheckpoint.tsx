import { useCallback, useEffect, useState, type ComponentType } from "react";
import type { MindContent } from "@/lib/mind";

type Walk = ComponentType<{ content: MindContent }>;
type Phase = "arrive" | "inspect" | "cleared" | "stopped";

const MIN_INSPECT_MS = 2600;
const TIMEOUT_MS = 20000;

const CSS = `
.mc{position:relative;overflow:hidden;height:min(calc(100svh - 7.5rem),920px);min-height:420px;border-radius:16px;border:1px solid color-mix(in oklab,var(--foreground) 15%,transparent);background:linear-gradient(180deg,color-mix(in oklab,var(--background) 70%,#0b1638) 0%,var(--background) 72%);color:var(--foreground)}
.mc svg{position:absolute;left:0;right:0;bottom:0;width:100%;height:auto;max-height:80%}
.mc .sil{fill:color-mix(in oklab,var(--foreground) 88%,var(--background))}
.mc .dark{fill:var(--background)}
.mc .gold{fill:var(--gold)}
.mc .van{transform:translateX(-260px)}
.mc.arrive .van,.mc.inspect .van,.mc.stopped .van{animation:mc-in 2.2s cubic-bezier(.2,.7,.3,1) forwards}
.mc.cleared .van{transform:translateX(330px);animation:mc-out 2.4s cubic-bezier(.5,0,.6,1) forwards}
@keyframes mc-in{to{transform:translateX(330px)}}
@keyframes mc-out{0%{transform:translateX(330px)}35%{transform:translateX(420px)}100%{transform:translateX(1150px)}}
.mc .body{animation:mc-bob .5s ease-in-out infinite alternate}
@keyframes mc-bob{to{transform:translateY(1.5px)}}
.mc .wheel{transform-box:fill-box;transform-origin:center;animation:mc-spin .5s linear infinite}
.mc.inspect .wheel,.mc.stopped .wheel{animation-play-state:paused}
@keyframes mc-spin{to{transform:rotate(360deg)}}
.mc .boom{transform-box:fill-box;transform-origin:0% 50%;transition:transform .8s ease}
.mc.cleared .boom{transform:rotate(-80deg)}
.mc .beam{opacity:0;transition:opacity .4s}
.mc.inspect .beam{opacity:.55;animation:mc-scan 1.4s ease-in-out infinite alternate}
@keyframes mc-scan{to{transform:translateX(-14px)}}
.mc .lamp{fill:var(--gold)}
.mc.stopped .lamp{fill:#e0802e;animation:mc-blink .8s steps(2) infinite}
@keyframes mc-blink{50%{opacity:.2}}
.mc .gl,.mc .gr{transform-box:fill-box;transition:transform 1s ease .6s}
.mc .gl{transform-origin:0% 50%}.mc .gr{transform-origin:100% 50%}
.mc.cleared .gl{transform:scaleX(.08)}.mc.cleared .gr{transform:scaleX(.08)}
.mc .glow{opacity:.25;transition:opacity 1s ease .6s}.mc.cleared .glow{opacity:.9}
.mc .fade{position:absolute;inset:0;background:var(--background);opacity:0;pointer-events:none}
.mc.cleared .fade{animation:mc-fade .6s ease 2s forwards}
@keyframes mc-fade{to{opacity:1}}
.mc .status{position:absolute;left:0;right:0;top:12%;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 16px}.mc .status .row{display:flex;flex-wrap:wrap;justify-content:center}
.mc .status p{margin:0;font-family:var(--font-serif,Georgia),serif;font-size:clamp(18px,3.4vw,26px)}
.mc .status small{display:block;margin-top:6px;color:var(--muted-foreground);font-size:14px}
.mc .status button,.mc .status a{display:inline-block;margin:14px 6px 0;padding:10px 18px;border-radius:999px;border:1px solid var(--gold);font-size:15px}
.mc .status button{background:var(--gold);color:var(--background)}
.mc .status a{color:var(--gold)}
.mc .star{fill:var(--gold);opacity:.5}
@media (prefers-reduced-motion:reduce){.mc *,.mc{animation:none!important;transition:none!important}.mc .van{transform:translateX(330px)!important}}
`;

function Guard({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 0) ${flip ? "scale(-1 1)" : ""}`} className="sil">
      <circle cx="0" cy="226" r="7" />
      <rect x="-9" y="219" width="18" height="4" rx="2" />
      <path d="M-8 234h16l3 34h-6l-2 32h-6l-1-24-1 24h-6l-2-32h-6z" />
      <rect x="6" y="244" width="30" height="3" rx="1" transform="rotate(-12 6 244)" />
      <path className="beam gold" d="M-10 248 L-90 228 L-90 292 Z" opacity="0" />
    </g>
  );
}

export function MindCheckpoint({ fallbackText, children }: { fallbackText: React.ReactNode; children: (Walk: Walk) => React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>("arrive");
  const [Walk, setWalk] = useState<Walk | null>(null);
  const [entered, setEntered] = useState(false);
  const [reason, setReason] = useState("");
  const [attempt, setAttempt] = useState(0);

  const run = useCallback(() => {
    setPhase("arrive");
    setReason("");
    let alive = true;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const minWait = new Promise((r) => setTimeout(r, reduce ? 300 : MIN_INSPECT_MS));
    const inspectT = setTimeout(() => alive && setPhase("inspect"), reduce ? 0 : 2000);
    const stop = (why: string) => { if (alive) { clearTimeout(inspectT); setReason(why); setPhase("stopped"); } };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setTimeout(() => stop("No internet connection. The guards can't clear the van."), reduce ? 0 : 2200);
      return () => { alive = false; };
    }
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), TIMEOUT_MS));
    Promise.all([Promise.race([import("@/components/mind/MindWalk"), timeout]), minWait])
      .then(([mod]) => {
        if (!alive) return;
        clearTimeout(inspectT);
        setWalk(() => mod.default as Walk);
        setPhase("cleared");
        setTimeout(() => alive && setEntered(true), reduce ? 200 : 2600);
      })
      .catch((e: unknown) => stop(
        navigator.onLine === false ? "Connection lost. The guards stopped the van."
        : e instanceof Error && e.message === "timeout" ? "The connection is too slow. The guards stopped the van."
        : "Something went wrong at the checkpoint. The van was stopped.",
      ));
    return () => { alive = false; clearTimeout(inspectT); };
  }, []);

  useEffect(() => run(), [run, attempt]);
  useEffect(() => {
    const on = () => phase === "stopped" && setAttempt((a) => a + 1);
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, [phase]);

  if (entered && Walk) return <>{children(Walk)}</>;
  if (phase === "stopped" && reason === "text") return <>{fallbackText}</>;

  const status = phase === "arrive" ? "Approaching the mind border…"
    : phase === "inspect" ? "Checkpoint inspection in progress…"
    : phase === "cleared" ? "Access cleared. Entering the mind." : "Access stopped";

  return (
    <div className={`mc ${phase}`} role="status" aria-live="polite">
      <style>{CSS}</style>
      <div className="status">
        <p>{status}</p>
        {phase === "stopped" && (
          <>
            <small>{reason}</small>
            <div className="row"><button type="button" onClick={() => setAttempt((a) => a + 1)}>Try again</button>
            <a href="#text" onClick={(e) => { e.preventDefault(); setReason("text"); }}>Read the text version</a></div>
          </>
        )}
      </div>
      <svg viewBox="0 0 1000 320" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        {[[80,40],[220,80],[400,30],[610,70],[780,40],[920,90]].map(([x,y]) => <circle key={x} className="star" cx={x} cy={y} r="1.6" />)}
        <path className="sil" opacity=".25" d="M0 250 Q150 190 300 240 T620 230 T1000 235 V320 H0Z" />
        <rect className="sil" x="0" y="298" width="1000" height="22" />
        <rect className="gold" x="0" y="306" width="1000" height="2" opacity=".35" />
        {/* Grand gate */}
        <g>
          <ellipse className="gold glow" cx="840" cy="250" rx="60" ry="70" />
          <rect className="sil" x="770" y="170" width="14" height="130" />
          <rect className="sil" x="896" y="170" width="14" height="130" />
          <path className="sil" d="M764 172 Q840 120 916 172 L916 180 Q840 132 764 180Z" />
          <circle className="gold" cx="840" cy="146" r="5" />
          <g className="gl"><rect className="sil" x="784" y="190" width="56" height="108" opacity=".85" />{[0,1,2,3].map((i)=><rect key={i} className="dark" x={790+i*13} y="196" width="5" height="96" />)}</g>
          <g className="gr"><rect className="sil" x="840" y="190" width="56" height="108" opacity=".85" />{[0,1,2,3].map((i)=><rect key={i} className="dark" x={846+i*13} y="196" width="5" height="96" />)}</g>
        </g>
        {/* Roadblock */}
        <g>
          <rect className="sil" x="560" y="250" width="10" height="50" />
          <circle className="lamp" cx="565" cy="244" r="5" />
          <g className="boom">
            <rect className="sil" x="568" y="262" width="120" height="7" />
            {[0,1,2,3,4].map((i)=><rect key={i} className="gold" x={578+i*22} y="262" width="10" height="7" />)}
          </g>
        </g>
        <Guard x={545} flip />
        <Guard x={712} />
        {/* Van */}
        <g className="van">
          <g className="body sil">
            <path d="M10 288 V246 Q12 232 30 230 H128 Q142 230 150 246 L168 262 Q176 266 176 276 V288Z" />
            <rect className="dark" x="30" y="238" width="30" height="18" rx="2" />
            <rect className="dark" x="66" y="238" width="30" height="18" rx="2" />
            <path className="dark" d="M104 238 H128 Q136 238 142 248 L150 258 H104Z" />
            <rect className="gold" x="170" y="270" width="6" height="5" rx="1" />
            <rect x="24" y="222" width="100" height="5" rx="2" />
          </g>
          {[44,140].map((cx)=><g key={cx} className="wheel"><circle className="sil" cx={cx} cy="290" r="11" /><circle className="dark" cx={cx} cy="290" r="4" /><rect className="dark" x={cx-1} y="280" width="2" height="20" /></g>)}
        </g>
      </svg>
      <div className="fade" />
    </div>
  );
}
