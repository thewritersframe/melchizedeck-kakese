import { useEffect, useRef } from "react";
import type { MindContent } from "@/lib/mind";
import { runMindWalk } from "./mindEngine";

const FONTS = "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400&family=Shadows+Into+Light&display=swap";

const CSS = `
.mw { --bg: var(--background); --ink: var(--foreground); --muted: var(--muted-foreground);
  --panel: color-mix(in oklab, var(--card) 90%, transparent); --line: color-mix(in oklab, var(--foreground) 20%, transparent);
  --accent: var(--primary); --accent-ink: var(--primary-foreground); --room: var(--gold); --warm: var(--gold); --cool: oklch(0.72 0.06 225);
  --display: "Playfair Display", ui-serif, Georgia, serif; --body: "Shadows Into Light", ui-sans-serif, system-ui, sans-serif; --mono: var(--body);
  position: relative; isolation: isolate; overflow: hidden; box-sizing: border-box; height: min(calc(100svh - 7.5rem), 920px); min-height: 520px;
  background: var(--bg); color: var(--ink); font: 400 16px/1.5 var(--body);
  padding-inline: max(16px, env(safe-area-inset-left, 0px)); border: 1px solid var(--line); border-radius: 16px; }
.light .mw { --cool: oklch(0.5 0.06 225); }
@media (prefers-color-scheme: light) { :root:not(.dark):not(.light) .mw { --cool: oklch(0.5 0.06 225); } }
.mw .contact a { color: var(--gold); text-decoration: underline; }
.mw .textview a { color: var(--gold); text-decoration: underline; }

.mw *, .mw *::before, .mw *::after { box-sizing: border-box; }
.mw #stage { position: absolute; inset: 0; background: var(--bg); }
.mw #stage canvas { display: block; width: 100%; height: 100%; touch-action: none; cursor: grab; }
.mw #stage canvas:active { cursor: grabbing; }
.mw .hud {
  position: relative; z-index: 2; height: 100%;
  display: flex; flex-direction: column; justify-content: space-between;
  padding-block: 14px; pointer-events: none; gap: 12px;
}
.mw .hud > * { pointer-events: auto; }
.mw .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; pointer-events: none; }
.mw .top > * { pointer-events: auto; }
.mw .brand { margin: 0; font: 400 14px/1.4 var(--display); letter-spacing: .12em; text-transform: uppercase; color: var(--ink); text-shadow: 0 1px 10px var(--bg); }
.mw .brand b { color: var(--gold); font-weight: inherit; }
.mw .brand span { color: var(--muted); display: block; font-family: var(--body); letter-spacing: .1em; text-transform: none; font-size: 15px; }
.mw .tip { margin: 6px 0 0; max-width: 30ch; font: 400 15px/1.4 var(--body); color: var(--muted); text-shadow: 0 1px 10px var(--bg); pointer-events: none; }
.mw button { font: 400 16px/1 var(--body); color: var(--ink); background: transparent; border: 1px solid var(--line); border-radius: 999px; padding: 10px 16px; cursor: pointer; min-height: 40px; transition: border-color .2s, background .2s; }
.mw button:hover { border-color: var(--gold); }
.mw button:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
.mw button.primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
.mw button.primary:hover { filter: brightness(1.08); }
.mw .skip { background: var(--panel); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
.mw .eyebrow { margin: 0; font: 400 14px/1.5 var(--body); letter-spacing: .26em; text-transform: uppercase; color: color-mix(in srgb, var(--room) 70%, var(--ink)); }
.mw .intro { align-self: center; margin: auto; width: min(520px, 100%); max-height: 100%; overflow-y: auto; background: var(--panel); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid var(--line); border-radius: 24px; padding: 26px 24px; display: flex; flex-direction: column; gap: 14px; }
.mw .intro h1 { margin: 0; font: 500 clamp(34px, 7vw, 50px)/1.05 var(--display); text-wrap: balance; letter-spacing: -.01em; }
.mw .intro p { margin: 0; color: var(--ink); max-width: 62ch; }
.mw .intro .sides { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.mw .intro .sides div { border-top: 2px solid; padding-top: 8px; font-size: 15px; color: var(--muted); }
.mw .intro .sides b { display: block; color: var(--ink); font: 500 16px/1.3 var(--display); margin-bottom: 2px; }
.mw .intro .sides .l { border-color: var(--warm); }
.mw .intro .sides .r { border-color: var(--cool); }
.mw .intro .hint { font: 400 14px/1.5 var(--mono); color: var(--muted); }
.mw .actions { display: flex; flex-wrap: wrap; gap: 10px; }
.mw .card { align-self: center; width: min(440px, 100%); background: var(--panel); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid var(--line); border-radius: 20px; padding: 8px 14px 12px; display: flex; flex-direction: column; gap: 6px; }
.mw .map { position: relative; height: 44px; margin: 0 2px; }
.mw .map::before { content: ""; position: absolute; left: 0; right: 0; top: 22px; height: 1px; background: var(--line); }
.mw .dot { position: absolute; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 50%; min-height: 0; transform: translate(-50%, -50%); background: transparent; }
.mw .dot::before { content: ""; position: absolute; left: 50%; top: 50%; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; border: 1.5px solid color-mix(in srgb, var(--c) 65%, var(--ink)); background: transparent; transition: transform .25s, background .25s, box-shadow .25s; }
.mw .dot.seen::before { background: color-mix(in srgb, var(--c) 45%, transparent); }
.mw .dot.now::before { background: var(--c); transform: scale(1.5); box-shadow: 0 0 14px var(--c); }
.mw .dot:hover { border: 0; }
.mw .dot:focus-visible { outline: 2px solid var(--c); outline-offset: 0; }
.mw .legend { display: flex; justify-content: space-between; margin: -4px 2px 0; font: 400 12px/1.3 var(--mono); letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.mw .body { display: flex; flex-direction: column; gap: 4px; transition: opacity .3s, transform .3s; max-height: min(24vh, 170px); overflow-y: auto; min-width: 0; }
.mw .body.hide { opacity: 0; transform: translateY(6px); pointer-events: none; }
.mw .body h2 { margin: 0; font: 500 clamp(22px, 4vw, 27px)/1.1 var(--display); text-wrap: balance; }
.mw .body .place { margin: 0; font: 400 14px/1.3 var(--mono); color: var(--muted); }
.mw .body .text { margin: 2px 0 0; max-width: 62ch; font-size: 15px; line-height: 1.4; }
.mw .body .meaning { margin: 2px 0 0; padding-left: 10px; border-left: 2px solid var(--room); font: italic 400 15px/1.4 var(--display); color: var(--ink); max-width: 56ch; }
.mw .contact { display: flex; flex-direction: column; gap: 4px; font: 400 14px/1.4 var(--mono); color: var(--muted); border: 1px dashed var(--line); padding: 8px 10px; border-radius: 8px; }
.mw .body .actions { margin-top: 2px; }
.mw .card button { min-height: 34px; padding: 7px 14px; font-size: 15px; }
.mw .bin { position: absolute; z-index: 4; left: max(16px, env(safe-area-inset-left, 0px)); right: max(16px, env(safe-area-inset-right, 0px)); bottom: calc(14px + env(safe-area-inset-bottom, 0px)); margin: 0 auto; width: min(560px, 100%); max-height: 72vh; overflow-y: auto; background: var(--panel); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid var(--line); border-radius: 24px; padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 10px; }
.mw .bin h2 { margin: 0; font: 500 clamp(26px, 5vw, 34px)/1.1 var(--display); text-wrap: balance; }
.mw .bin .place { margin: 0; font: 400 14px/1.4 var(--mono); color: var(--muted); }
.mw .bin ul { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.mw .bin li { display: flex; flex-direction: column; gap: 2px; padding-top: 10px; border-top: 1px solid var(--line); animation: mwspill .55s both; animation-delay: calc(var(--i) * .1s); }
.mw .bin li strong { font: 500 18px/1.3 var(--display); }
.mw .bin li span { color: var(--muted); }
@keyframes mwspill { from { opacity: 0; transform: translateY(-12px) rotate(-1.2deg); } to { opacity: 1; transform: none; } }
.mw .textview { position: absolute; inset: 0; z-index: 5; overflow-y: auto; background: var(--bg); color: var(--ink); padding: calc(24px + env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-left, 0px)) calc(40px + env(safe-area-inset-bottom, 0px)); }
.mw .textview .wrap { max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 28px; }
.mw .textview h1 { margin: 0; font: 500 clamp(36px, 7vw, 56px)/1.05 var(--display); text-wrap: balance; }
.mw .textview h2 { margin: 0; font: 500 26px/1.15 var(--display); }
.mw .textview article { border-top: 1px solid var(--line); padding-top: 14px; display: flex; flex-direction: column; gap: 6px; }
.mw .textview article .eyebrow { color: color-mix(in srgb, var(--c) 70%, var(--ink)); }
.mw .textview p { margin: 0; max-width: 62ch; }
.mw .textview .meaning { font: italic 400 17px/1.45 var(--display); color: var(--muted); }
.mw .textview .group { margin: 0; font: 400 14px/1.4 var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
@media (max-width: 520px) {
.mw { font-size: 15px; }
.mw .card { padding: 8px 12px 10px; }
.mw .body { max-height: min(22vh, 150px); }
.mw .intro { padding: 20px 18px; }
}
@media (prefers-reduced-motion: reduce) {
.mw .bin li { animation: none; }
.mw .body, .mw .dot::before { transition: none; }
}`;

/** The "Inside my mind" first-person 3D walk. Client-only; all words and colours come from `content`. */
export default function MindWalk({ content }: { content: MindContent }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!document.querySelector(`link[href="${FONTS}"]`)) {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = FONTS;
      document.head.appendChild(l);
    }
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return runMindWalk(el, content);
  }, [content]);

  return (
    <div ref={ref} className="mw">
      <style>{CSS}</style>
      <div id="stage" role="img" aria-label="A first-person 3D walk through a brain: a central corridor with four rooms on each side" />
      <div className="hud">
        <div className="top">
          <div>
            <p className="brand" />
            <p className="tip" />
          </div>
          <button className="skip" id="openText" type="button" />
        </div>

        <div className="intro" id="intro">
          <p className="eyebrow" />
          <h1 />
          <p id="introBody" />
          <div className="sides">
            <div className="l" id="sideL" />
            <div className="r" id="sideR" />
          </div>
          <div className="actions">
            <button className="primary" id="enter" type="button" />
            <button id="introText" type="button" />
          </div>
          <p className="hint" id="introHint" />
        </div>

        <div className="card" id="card" hidden>
          <div className="map" id="map" />
          <div className="legend"><span id="legendUp" /><span id="legendDown" /></div>
          <div className="body" id="body" aria-live="polite">
            <p className="eyebrow" id="eyebrow" />
            <h2 id="title" />
            <p className="place" id="place" />
            <p className="text" id="text" />
            <p className="meaning" id="meaning" />
            <div className="contact" id="contact" hidden />
            <div className="actions">
              <button id="prev" type="button" />
              <button className="primary" id="next" type="button" />
            </div>
          </div>
        </div>
      </div>

      <div className="bin" id="bin" hidden role="dialog" aria-label="Dustbin contents">
        <p className="eyebrow" id="binEyebrow" />
        <h2 id="binTitle" />
        <p className="place" id="binSub" />
        <ul id="binList" />
        <div className="actions"><button className="primary" id="binClose" type="button" /></div>
      </div>

      <section className="textview" id="textview" hidden aria-label="Text version of About">
        <div className="wrap">
          <div className="actions"><button id="closeText" type="button" /></div>
          <header>
            <p className="eyebrow" id="tvEyebrow" />
            <h1 id="tvName" />
            <p id="tvBio" />
          </header>
          <div id="textRooms" style={{ display: "flex", flexDirection: "column", gap: 22 }} />
          <article style={{ ["--c" as string]: "#e0a02a" }}>
            <p className="eyebrow" id="tvContactH" />
            <div id="tvContact" />
          </article>
        </div>
      </section>
    </div>
  );
}
