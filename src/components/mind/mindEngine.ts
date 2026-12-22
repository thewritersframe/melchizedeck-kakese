// @ts-nocheck
/* The Inside My Mind walk: plain three.js (r128), ported unchanged from the approved design. Only colours, words and the page it sits in differ. */
import * as THREE from "three";

export function runMindWalk(root: HTMLElement, content: any, hooks?: any): () => void {
  hooks = hooks || { isSubscriber: function () { return false; }, subscribe: function () { return Promise.reject(new Error("no")); } };
  var subscribed = false; try { subscribed = !!hooks.isSubscriber(); } catch (e) {}
  var cleanups = [], alive = true;
  function listen(t, e, f, o) { t.addEventListener(e, f, o); cleanups.push(function () { t.removeEventListener(e, f, o); }); }
  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  function css(c) { return "#" + c.toString(16).padStart(6, "0"); }
  function norm(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- Content (from the admin, with the approved wording as the default) ---------- */
  var cu = content.ui;
  var ROOMS = content.rooms.map(function (r, i) {
    return { side: r.side === "left" ? -1 : 1, code: r.code, hemi: r.side === "left" ? cu.leftHemi + " · " + cu.roots : cu.rightHemi + " · " + cu.reach,
      name: r.name, place: r.place, kind: r.kind, color: r.color, text: r.text, meaning: r.meaning, photos: r.photos, walls: r.walls || [], video: r.video || null, z: -9 - 7 * i };
  });
  var EXIT = { exit: true, code: "End", hemi: "The end of the corridor", name: content.end.name, place: content.end.place, color: 0xfff0c8,
    text: content.end.text, meaning: content.end.meaning };
  var CORRIDOR = { corridor: true, code: "", hemi: content.corridor.name, name: content.corridor.name, place: content.corridor.place, color: 0xffe2b0,
    text: content.corridor.text, meaning: "" };
  var BINS = content.bins.map(function (b) {
    return { side: b.side === "left" ? -1 : 1, z: b.z, title: b.title, word: b.word, items: b.items.map(function (it) { return { t: it.title, d: it.description }; }) };
  });
  var ALL = ROOMS.concat([EXIT]);
  var NR = ROOMS.length;
  /* Every room after the first asks for a subscription. The exit room and the corridor stay open. */
  function isLocked(r) { return !subscribed && ROOMS.indexOf(r) > 0; }

  // reset anything a previous run left in the page (React strict mode runs effects twice in dev)
  ["intro"].forEach(function (id) { var e = root.querySelector("#" + id); if (e) e.hidden = false; });
  ["card", "bin", "textview", "navs", "gate", "notice"].forEach(function (id) { var e = root.querySelector("#" + id); if (e) e.hidden = true; });
  var mp = root.querySelector("#map"); if (mp) mp.textContent = "";
  var stg = root.querySelector("#stage"); if (stg) { stg.hidden = false; stg.textContent = ""; }
  var hd = root.querySelector(".hud"); if (hd) hd.hidden = false;
  var cb = root.querySelector("#closeText"); if (cb) cb.hidden = false;
  /* ---------- Helpers ---------- */
  function $(id) { return root.querySelector("#" + id); }


  /* ---------- Static words from the admin ---------- */
  var ui = content.ui, cIntro = content.intro, cCorr = content.corridor, cEnd = content.end, cTxt = content.text;
  (function fillStatic() {
    function setT(sel, txt) { var el = root.querySelector(sel); if (el) el.textContent = txt; }
    setT(".tip", ui.hint);
    setT("#intro .eyebrow", cIntro.eyebrow); setT("#intro h1", cIntro.title); setT("#introBody", cIntro.body);
    setT("#enter", cIntro.enter);
    setT("#prev", "‹"); setT("#next", "›");
    setT("#legendUp", ui.legendUp); setT("#legendDown", ui.legendDown);
    var ct = $("contact"); ct.textContent = "";
    var em = document.createElement("a"); em.href = "mailto:" + cEnd.email; em.textContent = cEnd.email; ct.appendChild(em);
    var so = document.createElement("span"); so.textContent = cEnd.social; ct.appendChild(so);
    var cs = document.createElement("span"); cs.textContent = cEnd.contact; ct.appendChild(cs);
    var cl = document.createElement("a"); cl.href = "/contact"; cl.textContent = cEnd.contactLink; ct.appendChild(cl);
    setT("#binEyebrow", ui.binEyebrow); setT("#binSub", ui.binSub); setT("#binClose", ui.closeBin);
    setT("#closeText", ui.back);
  })();

  /* ---------- Text version (always available) ---------- */
  (function buildText() {
    function setT(id, txt) { $(id).textContent = txt; }
    setT("tvEyebrow", cIntro.eyebrow); setT("tvName", cTxt.name); setT("tvBio", cTxt.bio); setT("tvContactH", cTxt.contactHeading);
    var tc = $("tvContact"); tc.textContent = "";
    var p1 = document.createElement("p"); var e1 = document.createElement("a"); e1.href = "mailto:" + cEnd.email; e1.textContent = cEnd.email; p1.appendChild(e1); tc.appendChild(p1);
    var p2 = document.createElement("p"); p2.textContent = cEnd.social; tc.appendChild(p2);
    var p3 = document.createElement("p"); p3.appendChild(document.createTextNode(cTxt.contact + " "));
    var e3 = document.createElement("a"); e3.href = "/contact"; e3.textContent = cEnd.contactLink; p3.appendChild(e3); tc.appendChild(p3);
    var host = $("textRooms"), lastSide = 0; host.textContent = "";
    ROOMS.slice().sort(function (a, b) { return (a.side - b.side) || (a.z < b.z ? 1 : -1); }).forEach(function (r) {
      if (r.side !== lastSide) { var g = document.createElement("p"); g.className = "group"; g.textContent = r.side < 0 ? cTxt.leftHeading : cTxt.rightHeading; host.appendChild(g); lastSide = r.side; }
      var a = document.createElement("article"); a.style.setProperty("--c", css(r.color));
      var e = document.createElement("p"); e.className = "eyebrow"; e.textContent = r.code + " · " + r.place;
      var h = document.createElement("h2"); h.textContent = r.name;
      var lockedTv = isLocked(r);
      var t = document.createElement("p"); t.textContent = lockedTv ? "This room is for subscribers. Subscribe in the footer, then come back to read it." : r.text;
      var m = document.createElement("p"); m.className = "meaning"; m.textContent = lockedTv ? "" : r.meaning;
      a.appendChild(e); a.appendChild(h); a.appendChild(t); a.appendChild(m);
      (lockedTv ? [] : (r.photos || [])).forEach(function (ph) { if (ph.caption) { var cp = document.createElement("p"); cp.className = "meaning"; cp.textContent = ph.caption; a.appendChild(cp); } });
      host.appendChild(a);
    });
    var gb = document.createElement("p"); gb.className = "group"; gb.textContent = cTxt.binsHeading; host.appendChild(gb);
    BINS.forEach(function (b) {
      var a = document.createElement("article"); a.style.setProperty("--c", "#ffe2b0");
      var h = document.createElement("h2"); h.textContent = b.title; a.appendChild(h);
      b.items.forEach(function (it) { var q = document.createElement("p"); q.textContent = it.t + ": " + it.d; a.appendChild(q); });
      host.appendChild(a);
    });
  })();
  var textview = $("textview");
  function showText(on) { textview.hidden = !on; if (on) textview.scrollTop = 0; }
  $("closeText").addEventListener("click", function () { showText(false); });

  function noWebGL() {
    $("stage").hidden = true; root.querySelector(".hud").hidden = true; $("closeText").hidden = true;
    textview.hidden = false;
  }
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { renderer = null; }
  if (!renderer) { noWebGL(); return function () {}; }
  var stageEl = $("stage");

  /* ---------- Scene ---------- */
  var BG = 0x110c08;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(BG, 1);
  stageEl.appendChild(renderer.domElement);
  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x110c08, 0.036);
  var camera = new THREE.PerspectiveCamera(68, 1, 0.1, 120);
  camera.rotation.order = "YXZ";
  var baseFov = 68, zoom = 1;
  function resize() {
    var w = Math.max(1, stageEl.clientWidth), h = Math.max(1, stageEl.clientHeight);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    baseFov = camera.aspect < 0.9 ? 82 : 68;
    camera.fov = baseFov / zoom;
    camera.updateProjectionMatrix();
  }
  listen(window, "resize", resize);
  resize();
  if (window.ResizeObserver) { var ro = new ResizeObserver(resize); ro.observe(stageEl); cleanups.push(function () { ro.disconnect(); }); }

  var ambient = new THREE.AmbientLight(0xb5a58c, 0.75); scene.add(ambient);
  var hemi = new THREE.HemisphereLight(0xeadcc0, 0x2e2012, 0.45); scene.add(hemi);
  var camLight = new THREE.PointLight(0xfff0dc, 0.9, 11);
  scene.add(camLight);

  function mk(g, m) { return new THREE.Mesh(g, m); }
  function basic(c, o) { return new THREE.MeshBasicMaterial({ color: c, transparent: o !== undefined && o < 1, opacity: o === undefined ? 1 : o }); }
  var ADD = [];
  function add(c, o) { var m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); ADD.push(m); return m; }
  function lam(c, e, ei) { return new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000, emissiveIntensity: ei || 0 }); }

  /* ---------- Brain tissue: folded cortex texture with a neuron network ---------- */
  function foldCanvas() {
    var S = 512, c = document.createElement("canvas"); c.width = c.height = S;
    var x = c.getContext("2d"), i, k;
    x.fillStyle = "#4a3a2b"; x.fillRect(0, 0, S, S);
    for (i = 0; i < 52; i++) {
      var y0 = Math.random() * S, ph = Math.random() * 6;
      [0, S, -S].forEach(function (off) {
        x.beginPath(); x.moveTo(-30, y0 + off);
        for (k = 0; k <= 9; k++) x.lineTo(k * 62 - 10 + (Math.random() * 24 - 12), y0 + off + Math.sin(k * 1.05 + ph) * 28 + (Math.random() * 18 - 9));
        x.lineWidth = 9 + Math.random() * 11; x.strokeStyle = "rgba(210,176,124,0.30)"; x.lineJoin = "round"; x.stroke();
        x.lineWidth = 2.2; x.strokeStyle = "rgba(30,20,10,0.65)"; x.stroke();
      });
    }
    var nodes = [];
    for (i = 0; i < 26; i++) nodes.push({ x: Math.random() * S, y: Math.random() * S });
    nodes.forEach(function (n, idx) {
      var near = nodes.map(function (m, j) { return { j: j, d: (m.x - n.x) * (m.x - n.x) + (m.y - n.y) * (m.y - n.y) }; })
        .filter(function (o) { return o.j !== idx; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 2);
      near.forEach(function (o) {
        var m = nodes[o.j];
        x.beginPath(); x.moveTo(n.x, n.y);
        x.quadraticCurveTo((n.x + m.x) / 2 + (Math.random() * 60 - 30), (n.y + m.y) / 2 + (Math.random() * 60 - 30), m.x, m.y);
        x.strokeStyle = "rgba(255,226,176,0.55)"; x.lineWidth = 1.6; x.stroke();
      });
    });
    nodes.forEach(function (n) {
      var g = x.createRadialGradient(n.x, n.y, 0, n.x, n.y, 14);
      g.addColorStop(0, "rgba(255,244,214,0.95)"); g.addColorStop(0.3, "rgba(255,210,150,0.5)"); g.addColorStop(1, "rgba(255,200,140,0)");
      x.fillStyle = g; x.beginPath(); x.arc(n.x, n.y, 14, 0, 6.283); x.fill();
    });
    return c;
  }
  var baseTex = new THREE.CanvasTexture(foldCanvas());
  baseTex.wrapS = baseTex.wrapT = THREE.RepeatWrapping;
  var maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
  function tissue(tint, rx, ry, glow) {
    var t = baseTex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = Math.min(4, maxAniso); t.needsUpdate = true;
    return new THREE.MeshLambertMaterial({ map: t, color: tint, emissive: tint, emissiveMap: t, emissiveIntensity: glow === undefined ? 0.34 : glow, side: THREE.DoubleSide });
  }
  /* Plain painted surface (no folds or nerves) for walls and ceilings. */
  var paintReg = [];
  function flatPaint(tint, glow, soft) { var m = new THREE.MeshLambertMaterial({ color: tint, emissive: tint, emissiveIntensity: glow, side: THREE.DoubleSide }); if (soft) paintReg.push({ m: m, tint: tint, glow: glow }); return m; }
  function glowSprite() {
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  }
  var sprite = glowSprite();

  var L = -72;
  var WARMT = 0xffcfae, COOLT = 0xc9d8e0, NEUT = 0xdccaa8;

  // floor, ceiling, end wall
  var floor = mk(new THREE.PlaneGeometry(3.8, 76), flatPaint(0xb09a7a, 0.22)); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -36); scene.add(floor);
  var ceil = mk(new THREE.PlaneGeometry(3.8, 76), flatPaint(NEUT, 0.25, true)); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3.6, -36); scene.add(ceil);
  var endWall = mk(new THREE.PlaneGeometry(3.8, 3.6), flatPaint(0xe8d6c0, 0.3, true)); endWall.position.set(0, 1.8, L); scene.add(endWall);

  // ceiling folds
  for (var i = 0; i < 22; i++) {
    var rib = mk(new THREE.BoxGeometry(3.8, 0.14, 0.34), lam(0x3a2c1c, 0x2a1d0e, 0.5));
    rib.position.set(0, 3.53, -2 - i * 3.3); scene.add(rib);
  }

  // glowing vessels along the ceiling
  for (var v = 0; v < 8; v++) {
    var bx = -1.5 + v * (3 / 7), pts = [];
    for (var zz = 2; zz >= -73; zz -= 5) pts.push(new THREE.Vector3(bx + Math.sin(zz * 0.4 + v) * 0.28, 3.44 + Math.sin(zz * 0.23 + v * 2) * 0.05, zz));
    var tube = mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.022, 5, false), basic(bx < 0 ? 0xe8a43a : 0x9bbccb, 0.85));
    scene.add(tube);
  }

  // hemisphere light strips along the floor edges
  var stripL = mk(new THREE.BoxGeometry(0.06, 0.04, 74), basic(0xe8a43a, 0.9)); stripL.position.set(-1.78, 0.03, -36); scene.add(stripL);
  var stripR = mk(new THREE.BoxGeometry(0.06, 0.04, 74), basic(0x9bbccb, 0.9)); stripR.position.set(1.78, 0.03, -36); scene.add(stripR);

  // portal at the end
  (function portal() {
    var c = document.createElement("canvas"); c.width = c.height = 256;
    var x = c.getContext("2d"), g = x.createRadialGradient(128, 128, 6, 128, 128, 128);
    g.addColorStop(0, "rgba(255,250,235,1)"); g.addColorStop(0.35, "rgba(255,226,170,0.9)"); g.addColorStop(1, "rgba(255,180,84,0)");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    var p = mk(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }));
    p.position.set(0, 1.7, L + 0.05); scene.add(p);
    var pl = new THREE.PointLight(0xffd9a0, 1.2, 16); pl.position.set(0, 1.8, L + 3); scene.add(pl);
  })();

  // wall segments with door gaps, frames, labels
  /* Neon signs: glowing letters that slide to the end of the sign and slide back, again and again. */
  var signs = [];
  function pingpong(t, range) {
    if (range <= 0) return 0;
    var sp = 42, dur = range / sp, total = 2 * (dur + 1.2), u = t % total;
    if (u < 1.2) return 0; u -= 1.2;
    if (u < dur) return u * sp;
    u -= dur; if (u < 1.2) return range;
    return range - (u - 1.2) * sp;
  }
  function neonSign(o) {
    var c = document.createElement("canvas"); c.width = 512; c.height = 128;
    var x = c.getContext("2d"), tex = new THREE.CanvasTexture(c), lastT = -1;
    function draw(t) {
      x.shadowBlur = 0; x.fillStyle = "#19120e"; x.fillRect(0, 0, 512, 128); x.textBaseline = "middle";
      var pulse = 0.5 + 0.5 * Math.sin(t * 3 + o.phase);
      x.lineWidth = 3; x.strokeStyle = o.glow; x.globalAlpha = 0.55 + 0.35 * pulse; x.shadowColor = o.glow; x.shadowBlur = 10; x.strokeRect(4, 4, 504, 120); x.globalAlpha = 1;
      x.shadowColor = o.glow; x.shadowBlur = 8 + 8 * pulse; x.fillStyle = o.prefixColor; x.font = o.prefixFont; x.fillText(o.prefix, 22, 64);
      var x0 = o.x0, avail = 506 - x0;
      x.save(); x.beginPath(); x.rect(x0 - 6, 8, 512 - x0, 112); x.clip();
      x.font = o.font; var tw = x.measureText(o.text).width, off = pingpong(t + o.phase, tw - avail + 6);
      x.shadowColor = o.glow; x.shadowBlur = 14 + 10 * pulse; x.fillStyle = o.color;
      x.fillText(o.text, x0 - off, 66); x.shadowBlur = 5; x.fillText(o.text, x0 - off, 66);
      x.restore(); tex.needsUpdate = true;
    }
    draw(0);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(0); });
    var m = mk(new THREE.PlaneGeometry(o.w, o.w / 4), new THREE.MeshBasicMaterial({ map: tex }));
    signs.push({ z: o.z, tick: function (t) { if (t === lastT) return; lastT = t; draw(t); } });
    return m;
  }
  function labelPlane(r) {
    var m = neonSign({ w: 2.2, z: r.z, phase: r.z * 0.37, glow: css(r.color), prefixColor: css(r.color), prefix: r.code, prefixFont: "700 38px 'Playfair Display', Georgia, serif",
      x0: 104, font: "600 34px system-ui, sans-serif", color: "#fff1d6", text: r.name });
    m.position.set(r.side * 1.88, 3.1, r.z);
    m.rotation.y = r.side < 0 ? Math.PI / 2 : -Math.PI / 2;
    return m;
  }


  /* ---------- Street murals: Brazilian-style wall paintings about me (names and quotes). Edit MURAL_TEXT to change the words. ---------- */
  var MURAL_TEXT = [
    { tag: "MELCHIZEDECK KAKESE", sub: "WRITER · YOUTH ADVOCATE" },
    { quote: "Our abilities can carry us to the stars, but it is the anchor of our character that keeps us in the sky." },
    { tag: "THE WRITER'S FRAME", sub: "STORIES · YOUTH · VOICE" }
  ];
  ROOMS.forEach(function (r) { var q = (String(r.meaning || "").match(/^.*?[.!?](?=\s|$)/) || [""])[0]; if (q && q.length > 24 && q.length < 120) MURAL_TEXT.push({ quote: q }); });
  var STREET = ["#009c3b", "#ffdf00", "#2b4fd8", "#ff3d7f", "#ff7a00", "#7b2cbf", "#00b7c2"];
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function muralTexture(spec, seed) {
    var W = 768, H = 486, c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d"), tex = new THREE.CanvasTexture(c); tex.anisotropy = Math.min(4, maxAniso);
    function draw() {
      var R = rng(seed * 977 + 13), base = STREET[seed % STREET.length];
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = base; x.fillRect(0, 0, W, H);
      for (var i = 0; i < 7; i++) {
        x.globalAlpha = 0.55; x.fillStyle = STREET[(seed + 1 + i) % STREET.length]; x.beginPath();
        var cx = R() * W, cy = R() * H, rr = 50 + R() * 110, kind = i % 3;
        if (kind === 0) x.arc(cx, cy, rr, 0, 6.283); else if (kind === 1) { x.moveTo(cx, cy - rr); x.lineTo(cx + rr, cy + rr); x.lineTo(cx - rr, cy + rr); x.closePath(); } else x.rect(cx - rr, cy - rr / 2, rr * 2, rr);
        x.fill();
      }
      x.globalAlpha = 0.22; x.fillStyle = "#111";
      for (var d = 0; d < 160; d++) { x.beginPath(); x.arc(R() * W, R() * H, 1.6 + R() * 2, 0, 6.283); x.fill(); }
      x.globalAlpha = 1; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
      if (spec.tag) {
        var size = 150, font = function (sz) { return "900 " + sz + "px Impact, 'Arial Black', sans-serif"; };
        x.font = font(size); while (x.measureText(spec.tag).width > W - 110 && size > 36) { size -= 4; x.font = font(size); }
        var cy2 = H * 0.46;
        x.fillStyle = "rgba(0,0,0,0.45)"; x.fillText(spec.tag, W / 2 + 9, cy2 + 9);
        x.strokeStyle = "#111"; x.lineWidth = size * 0.2; x.strokeText(spec.tag, W / 2, cy2);
        x.strokeStyle = "#fff"; x.lineWidth = size * 0.08; x.strokeText(spec.tag, W / 2, cy2);
        var gr = x.createLinearGradient(0, cy2 - size / 2, 0, cy2 + size / 2); gr.addColorStop(0, "#fff27a"); gr.addColorStop(1, "#ff8a1f");
        x.fillStyle = gr; x.fillText(spec.tag, W / 2, cy2);
        x.fillStyle = "#fff"; x.font = "700 34px system-ui, sans-serif"; x.strokeStyle = "#111"; x.lineWidth = 7;
        x.strokeText(spec.sub, W / 2, H * 0.78); x.fillText(spec.sub, W / 2, H * 0.78);
        x.fillStyle = "#111"; for (var k = 0; k < 7; k++) { var dx = 90 + R() * (W - 180); x.fillRect(dx, cy2 + size * 0.38, 5, 14 + R() * 34); }
      } else {
        var qs = 54, lines, qfont = function (sz) { return "700 " + sz + "px 'Shadows Into Light', 'Comic Sans MS', cursive"; };
        function wrap(sz) { x.font = qfont(sz); var words = spec.quote.split(" "), out = [], line = ""; words.forEach(function (w) { var t = line ? line + " " + w : w; if (x.measureText(t).width > W - 120 && line) { out.push(line); line = w; } else line = t; }); out.push(line); return out; }
        lines = wrap(qs); while (lines.length * qs * 1.15 > H - 150 && qs > 22) { qs -= 3; lines = wrap(qs); }
        var y0 = H * 0.44 - (lines.length - 1) * qs * 0.575;
        lines.forEach(function (ln, li) { var yy = y0 + li * qs * 1.15; x.strokeStyle = "#111"; x.lineWidth = qs * 0.2; x.strokeText(ln, W / 2, yy); x.fillStyle = "#fff8e0"; x.fillText(ln, W / 2, yy); });
        x.font = "900 30px Impact, 'Arial Black', sans-serif"; x.strokeStyle = "#111"; x.lineWidth = 7; x.strokeText("MELCHIZEDECK KAKESE", W - 200, H - 44); x.fillStyle = "#ffdf00"; x.fillText("MELCHIZEDECK KAKESE", W - 200, H - 44);
      }
      x.strokeStyle = "rgba(255,248,224,0.85)"; x.lineWidth = 12; x.strokeRect(6, 6, W - 12, H - 12);
      tex.needsUpdate = true;
    }
    draw();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    return tex;
  }
  var muralMats = MURAL_TEXT.slice(0, 10).map(function (sp, i) { var t = muralTexture(sp, i + 1); return new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.5 }); });
  var muralN = 0;
  function paintMurals(side, from, to) {
    var len = from - to, n = Math.floor(len / 3.6); if (n < 1) return;
    var step = len / n;
    for (var i = 0; i < n; i++) {
      var p = mk(new THREE.PlaneGeometry(3.0, 1.9), muralMats[muralN++ % muralMats.length]);
      p.position.set(side * 1.885, 1.25, from - step * (i + 0.5)); p.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(p);
    }
  }

  [-1, 1].forEach(function (side) {
    var tint = side < 0 ? WARMT : COOLT;
    var gaps = ROOMS.filter(function (r) { return r.side === side; }).sort(function (a, b) { return b.z - a.z; });
    var cursor = 2;
    function seg(from, to) {
      var len = from - to; if (len < 0.01) return;
      var m = mk(new THREE.BoxGeometry(0.2, 3.6, len), flatPaint(tint, 0.22, true));
      m.position.set(side * 2, 1.8, (from + to) / 2); scene.add(m);
      paintMurals(side, from, to);
    }
    gaps.forEach(function (r) {
      seg(cursor, r.z + 1.2); cursor = r.z - 1.2;
      var lint = mk(new THREE.BoxGeometry(0.2, 1.0, 2.4), flatPaint(tint, 0.22, true)); lint.position.set(side * 2, 3.1, r.z); scene.add(lint);
      var fm = basic(r.color);
      [-1.2, 1.2].forEach(function (dz) {
        var p = mk(new THREE.BoxGeometry(0.08, 2.6, 0.08), fm); p.position.set(side * 1.9, 1.3, r.z + dz); scene.add(p);
      });
      var top = mk(new THREE.BoxGeometry(0.08, 0.08, 2.48), fm); top.position.set(side * 1.9, 2.6, r.z); scene.add(top);
      scene.add(labelPlane(r));
    });
    seg(cursor, L);
  });

  /* ---------- Rooms ---------- */
  function floorRing(c, r) {
    var m = mk(new THREE.RingGeometry(r - 0.04, r, 56), basic(c, 0.7)); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; return m;
  }
  function placeholderPhoto(i) {
    var c = document.createElement("canvas"); c.width = 256; c.height = 192; var x = c.getContext("2d");
    var pal = [["#f7d9a0", "#e0a02a", "#6b4a24"], ["#cfe0e8", "#7fa3b5", "#3f5560"], ["#f3c9a0", "#d98b2b", "#5a3818"], ["#e8dfc8", "#c9873a", "#4a3320"], ["#d9e4ea", "#9fb8c4", "#41535c"]][i % 5];
    var gr = x.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, pal[0]); gr.addColorStop(1, pal[1]);
    x.fillStyle = gr; x.fillRect(0, 0, 256, 192);
    x.fillStyle = "rgba(255,250,235,0.9)"; x.beginPath(); x.arc(52 + (i * 41) % 150, 56, 22, 0, 6.283); x.fill();
    x.fillStyle = pal[2]; x.globalAlpha = 0.55; x.beginPath(); x.moveTo(0, 150); x.quadraticCurveTo(70, 90, 140, 140); x.quadraticCurveTo(200, 170, 256, 110); x.lineTo(256, 192); x.lineTo(0, 192); x.fill();
    x.globalAlpha = 0.9; x.beginPath(); x.moveTo(0, 175); x.quadraticCurveTo(90, 135, 170, 170); x.quadraticCurveTo(220, 185, 256, 160); x.lineTo(256, 192); x.lineTo(0, 192); x.fill();
    return new THREE.CanvasTexture(c);
  }
  var B = {};
  var MEM = (content.rooms.filter(function (r) { return r.kind === "memories"; })[0] || { photos: [] }).photos || [];
  var texList = [];
  var AMBSTEPS = (content.rooms.filter(function (r) { return r.kind === "ambition"; })[0] || { steps: [] }).steps || [];
  var AMB = null, AMBS = 1;
  /* Photos load nearest-room first, three at a time, and show a quiet "Loading" frame until the real picture arrives. */
  var photoCache = {}, imgQueue = [], imgActive = 0, imgTotal = 0, imgDone = 0;
  function pumpImages() {
    while (imgActive < 6 && imgQueue.length) {
      imgQueue.sort(function (a, b) { return a.pri - b.pri; });
      var job = imgQueue.shift(); imgActive++;
      job.run(function () { imgActive--; imgDone++; showPreload(); pumpImages(); });
    }
  }
  function photoTex(url, i, pri) {
    if (url && photoCache[url]) return photoCache[url];
    var c = document.createElement("canvas"); c.width = 640; c.height = 480;
    var x = c.getContext("2d");
    if (url) {
      var lg = x.createLinearGradient(0, 0, 640, 480); lg.addColorStop(0, "#2a1f15"); lg.addColorStop(1, "#3d2d1d");
      x.fillStyle = lg; x.fillRect(0, 0, 640, 480);
      x.fillStyle = "rgba(255,226,176,0.55)"; x.font = "500 34px Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("Loading…", 320, 240);
    } else { var ph = placeholderPhoto(i); x.drawImage(ph.image, 0, 0, 640, 480); ph.dispose(); }
    var tex = new THREE.CanvasTexture(c); texList.push(tex);
    if (url) {
      photoCache[url] = tex; imgTotal++;
      imgQueue.push({ pri: pri === undefined ? 9 : pri, run: function (done) {
        var img = new Image(); img.crossOrigin = "anonymous"; img.decoding = "async";
        img.onload = function () {
          var iw = img.naturalWidth, ih = img.naturalHeight;
          if (iw && ih) { var s2 = Math.max(640 / iw, 480 / ih), dw = iw * s2, dh = ih * s2; x.drawImage(img, (640 - dw) / 2, (480 - dh) / 2, dw, dh); tex.needsUpdate = true; }
          done();
        };
        img.onerror = function () { done(); };
        img.src = url;
      } });
      pumpImages();
    }
    return tex;
  }
  B.memories = function (c) {
    var g = new THREE.Group(), fr = [];
    /* Floating photos. Replace MEMORY_PHOTOS with the photos uploaded in the admin; these are stand-ins. */
    var texs = MEM.length ? MEM.map(function (p, i) { return photoTex(p.url, i); }) : [0, 1, 2, 3, 4].map(placeholderPhoto);
    var edge = lam(0xf3e2c3, c, 0.3);
    for (var i = 0; i < 14; i++) {
      var m = new THREE.Group();
      m.add(mk(new THREE.BoxGeometry(0.74, 0.56, 0.02), edge));
      var pm = new THREE.MeshBasicMaterial({ map: texs[i % texs.length] });
      var front = mk(new THREE.PlaneGeometry(0.66, 0.48), pm); front.position.z = 0.012; m.add(front);
      var back = mk(new THREE.PlaneGeometry(0.66, 0.48), pm); back.position.z = -0.012; back.rotation.y = Math.PI; m.add(back);
      m.userData = { a: (i / 14) * 6.283, r: 1.2 + (i % 3) * 0.4, h: 0.5 + ((i * 0.37) % 1) * 2, s: 0.2 + (i % 4) * 0.05 };
      fr.push(m); g.add(m);
    }
    var core = mk(new THREE.SphereGeometry(0.22, 16, 12), basic(c)); core.position.y = 1.5; g.add(core);
    g.add(floorRing(c, 1.9));
    g.tick = function (t) {
      fr.forEach(function (m) {
        var u = m.userData, a = u.a + t * u.s;
        m.position.set(Math.cos(a) * u.r, 1.5 + (u.h - 1.5) * 0.8 + Math.sin(t + u.a) * 0.07, Math.sin(a) * u.r);
        m.rotation.y = -a;
      });
      core.scale.setScalar(1 + Math.sin(t * 2) * 0.12);
    };
    return g;
  };
  B.people = function (c) {
    var g = new THREE.Group(), figs = [];
    var top = mk(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 32), lam(0x3a2a26, c, 0.35)); top.position.y = 0.72; g.add(top);
    var leg = mk(new THREE.CylinderGeometry(0.1, 0.14, 0.7, 12), lam(0x2a1f1c)); leg.position.y = 0.36; g.add(leg);
    var glow = mk(new THREE.SphereGeometry(0.2, 16, 12), add(c, 0.8)); glow.position.y = 1.15; g.add(glow);
    for (var i = 0; i < 7; i++) {
      var a = (i / 7) * 6.283, f = new THREE.Group();
      var body = mk(new THREE.CylinderGeometry(0.14, 0.2, 0.85, 12), lam(0x3a2a22, c, 0.5)); body.position.y = 0.43; f.add(body);
      var head = mk(new THREE.SphereGeometry(0.15, 12, 10), lam(0xe8c9a0, c, 0.2)); head.position.y = 1.0; f.add(head);
      f.position.set(Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55); f.userData.p = i; figs.push(f); g.add(f);
    }
    g.add(floorRing(c, 2.1));
    g.tick = function (t) {
      figs.forEach(function (f) { f.position.y = Math.sin(t * 1.5 + f.userData.p) * 0.03; });
      glow.scale.setScalar(1 + Math.sin(t * 2.2) * 0.15);
    };
    return g;
  };
  B.sport = function (c) {
    var g = new THREE.Group();
    g.add(floorRing(c, 2.1)); g.add(floorRing(c, 0.55));
    var ball = new THREE.Group();
    ball.add(mk(new THREE.SphereGeometry(0.33, 20, 14), lam(0xf5efe2, c, 0.25)));
    ball.add(mk(new THREE.IcosahedronGeometry(0.36, 1), new THREE.MeshBasicMaterial({ color: c, wireframe: true })));
    g.add(ball);
    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * 6.283 + 0.3, cone = mk(new THREE.ConeGeometry(0.12, 0.28, 12), basic(c));
      cone.position.set(Math.cos(a) * 1.5, 0.14, Math.sin(a) * 1.5); g.add(cone);
    }
    var sh = mk(new THREE.CircleGeometry(0.3, 20), basic(0x000000, 0.5)); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.025; g.add(sh);
    g.tick = function (t) {
      var h = Math.abs(Math.sin(t * 2.4));
      ball.position.y = 0.34 + h * 1.2; ball.rotation.x = t * 2; ball.rotation.z = t * 1.3;
      sh.scale.setScalar(1 - h * 0.45);
    };
    return g;
  };
  B.faith = function (c) {
    var g = new THREE.Group(), rings = [];
    var b1 = mk(new THREE.CylinderGeometry(0.9, 0.9, 3.8, 32, 1, true), add(c, 0.14)); b1.position.y = 1.9; g.add(b1);
    var b2 = mk(new THREE.CylinderGeometry(0.35, 0.35, 3.8, 24, 1, true), add(0xfff2d0, 0.3)); b2.position.y = 1.9; g.add(b2);
    var d = mk(new THREE.CircleGeometry(0.9, 32), add(c, 0.35)); d.rotation.x = -Math.PI / 2; d.position.y = 0.02; g.add(d);
    for (var i = 0; i < 3; i++) {
      var r = mk(new THREE.TorusGeometry(0.8 + i * 0.25, 0.012, 8, 64), basic(c)); r.rotation.x = Math.PI / 2; r.position.y = 0.7 + i * 0.55; r.userData.y = r.position.y; rings.push(r); g.add(r);
    }
    g.tick = function (t) {
      b1.material.opacity = 0.12 + Math.sin(t * 1.3) * 0.035;
      rings.forEach(function (r, i) { r.position.y = r.userData.y + Math.sin(t + i) * 0.1; r.scale.setScalar(1 + Math.sin(t * 1.4 + i) * 0.05); });
    };
    return g;
  };
  B.world = function (c) {
    var g = new THREE.Group(), globe = new THREE.Group(); globe.position.y = 1.5; g.add(globe);
    globe.add(mk(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: 0.5 })));
    var pts = new Float32Array(140 * 3);
    for (var i = 0; i < 140; i++) {
      var th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1);
      pts[i * 3] = 1.13 * Math.sin(ph) * Math.cos(th); pts[i * 3 + 1] = 1.13 * Math.cos(ph); pts[i * 3 + 2] = 1.13 * Math.sin(ph) * Math.sin(th);
    }
    var pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pts, 3));
    globe.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xfff2d0, size: 0.06 })));
    var mks = [];
    [[0.8, 0.9, 0.5], [-0.9, 0.3, 0.8], [0.2, -0.5, 1.0], [-0.3, 0.95, -0.7]].forEach(function (p) {
      var v = new THREE.Vector3(p[0], p[1], p[2]).normalize().multiplyScalar(1.12);
      var m = mk(new THREE.SphereGeometry(0.07, 10, 8), basic(0xffffff)); m.position.copy(v); globe.add(m); mks.push(m);
    });
    var ring = mk(new THREE.TorusGeometry(1.55, 0.01, 8, 80), basic(c, 0.7)); ring.position.y = 1.5; ring.rotation.x = 1.2; g.add(ring);
    g.add(floorRing(c, 1.9));
    g.tick = function (t) {
      globe.rotation.y = t * 0.25; ring.rotation.z = t * 0.2;
      mks.forEach(function (m, i) { m.scale.setScalar(1 + Math.sin(t * 3 + i * 1.7) * 0.5); });
    };
    return g;
  };
  function stairLabel(text, color) {
    var cv = document.createElement("canvas"); cv.width = 512; cv.height = 88;
    var x = cv.getContext("2d"), tex = new THREE.CanvasTexture(cv); texList.push(tex);
    function draw() {
      x.fillStyle = "#2e2314"; x.fillRect(0, 0, 512, 88); x.textAlign = "center"; x.textBaseline = "middle";
      var size = 56; x.font = "700 " + size + "px system-ui, sans-serif";
      while (x.measureText(text).width > 470 && size > 20) { size -= 2; x.font = "700 " + size + "px system-ui, sans-serif"; }
      x.shadowColor = color; x.shadowBlur = 16; x.fillStyle = "#fff1d6"; x.fillText(text, 256, 46); x.shadowBlur = 5; x.fillText(text, 256, 46); tex.needsUpdate = true;
    }
    draw();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    return mk(new THREE.PlaneGeometry(1.45, 1.45 * 88 / 512), new THREE.MeshBasicMaterial({ map: tex }));
  }
  B.ambition = function (c, s) {
    var g = new THREE.Group(), steps = [];
    for (var i = 0; i < 7; i++) {
      var h = 0.3 + i * 0.3, geo = new THREE.BoxGeometry(0.55, h, 1.6);
      var m = mk(geo, lam(0x2e2314, c, 0.2)); m.position.set(s * (-1.8 + i * 0.6), h / 2, 0); g.add(m); steps.push(m);
      var e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: c })); e.position.copy(m.position); g.add(e);
      if (AMBSTEPS[i]) {
        var lb = stairLabel(AMBSTEPS[i], css(c));
        lb.position.set(s * (-1.8 + i * 0.6) - s * 0.282, i === 0 ? 0.15 : h - 0.15, 0);
        lb.rotation.y = -s * Math.PI / 2; g.add(lb);
      }
    }
    AMB = g; AMBS = s;
    g.tick = function (t) {
      steps.forEach(function (m, i) { m.material.emissiveIntensity = 0.2 + 0.5 * Math.max(0, Math.sin(t * 2 - i * 0.6)); });
      if (g.userData.trophy) g.userData.trophy.rotation.y = t * 0.9;
    };
    return g;
  };
  B.goals = function (c, s) {
    var g = new THREE.Group(), rings = [], rad = [0.4, 0.8, 1.2, 1.6];
    rad.forEach(function (r, i) {
      var geo = new THREE.TorusGeometry(r, 0.035, 8, 64); geo.rotateY(Math.PI / 2);
      var m = mk(geo, basic(i % 2 ? 0xffffff : c)); m.position.set(s * 3, 1.6, 0); rings.push(m); g.add(m);
    });
    var core = mk(new THREE.SphereGeometry(0.16, 14, 10), basic(0xfff2d0)); core.position.set(s * 3, 1.6, 0); g.add(core);
    var arrow = new THREE.Group();
    var shaft = mk(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8), basic(0xffffff)); shaft.rotation.z = Math.PI / 2; arrow.add(shaft);
    var tip = mk(new THREE.ConeGeometry(0.07, 0.22, 10), basic(c)); tip.rotation.z = -Math.PI / 2; tip.position.x = 0.8; arrow.add(tip);
    arrow.rotation.y = s < 0 ? Math.PI : 0; arrow.position.y = 1.6; g.add(arrow);
    g.add(floorRing(c, 1.4));
    g.tick = function (t) {
      var p = clamp((t % 4) / 1.6, 0, 1);
      arrow.position.x = s * (-2 + p * 4.7);
      rings.forEach(function (m, i) { m.scale.setScalar(1 + Math.sin(t * 2 - i * 0.7) * 0.04); });
    };
    return g;
  };
  B.drafts = function (c) {
    var g = new THREE.Group(), pages = [];
    var cv = document.createElement("canvas"); cv.width = 128; cv.height = 170;
    var x = cv.getContext("2d"); x.strokeStyle = "#fff"; x.lineWidth = 3;
    for (var l = 0; l < 9; l++) { var w = l === 8 ? 50 : 96 - ((l * 17) % 30); x.beginPath(); x.moveTo(16, 24 + l * 16); x.lineTo(16 + w, 24 + l * 16); x.stroke(); }
    x.strokeRect(2, 2, 124, 166);
    var tex = new THREE.CanvasTexture(cv);
    for (var i = 0; i < 12; i++) {
      var m = mk(new THREE.PlaneGeometry(0.6, 0.8), new THREE.MeshBasicMaterial({ map: tex, color: c, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
      m.userData = { a: (i / 12) * 6.283 * 2.1, r: 0.6 + (i % 4) * 0.5, y0: (i * 0.29) % 3.2, v: 0.12 + (i % 3) * 0.05 };
      pages.push(m); g.add(m);
    }
    g.add(floorRing(c, 2.0));
    g.tick = function (t) {
      pages.forEach(function (m, i) {
        var u = m.userData, y = (u.y0 + t * u.v) % 3.4, a = u.a + t * 0.2;
        m.position.set(Math.cos(a) * u.r, 0.2 + y, Math.sin(a) * u.r);
        m.rotation.y = a + 1.2 + i;
        m.material.opacity = 0.6 * Math.sin((y / 3.4) * Math.PI);
      });
    };
    return g;
  };

  /* Museum wall pictures: framed art with a small plaque, added from the admin (up to 8 per room). */
  function plaque(text) {
    var cv = document.createElement("canvas"); cv.width = 384; cv.height = 72;
    var g = cv.getContext("2d"), tex = new THREE.CanvasTexture(cv); texList.push(tex);
    function draw() {
      g.fillStyle = "#19120e"; g.fillRect(0, 0, 384, 72); g.strokeStyle = "#c9973a"; g.lineWidth = 3; g.strokeRect(3, 3, 378, 66);
      g.fillStyle = "#f3e6c8"; g.textAlign = "center"; g.textBaseline = "middle";
      var size = 28; g.font = "500 " + size + "px 'Playfair Display', Georgia, serif";
      while (g.measureText(text).width > 350 && size > 14) { size -= 2; g.font = "500 " + size + "px 'Playfair Display', Georgia, serif"; }
      g.fillText(text, 192, 38); tex.needsUpdate = true;
    }
    draw();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    return tex;
  }
  var frameMat = lam(0x3a2814, 0x1a1208, 0.3), goldMat = basic(0xc9973a), lampMat = basic(0xffe2b0);
  function hangPicture(px, py, pz, rotY, w, h, photo, idx) {
    var g = new THREE.Group(); g.position.set(px, py, pz); g.rotation.y = rotY;
    g.add(mk(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.06), frameMat));
    var gl = mk(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.07), goldMat); gl.position.z = -0.002; g.add(gl);
    var pic = mk(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: photoTex(photo.url, idx, Math.abs(pz)) })); pic.position.z = 0.04; g.add(pic);
    var lamp = mk(new THREE.BoxGeometry(Math.min(0.7, w * 0.5), 0.03, 0.08), lampMat); lamp.position.set(0, h / 2 + 0.2, 0.06); g.add(lamp);
    if (photo.caption) {
      var pl = mk(new THREE.PlaneGeometry(0.9, 0.9 * 72 / 384), new THREE.MeshBasicMaterial({ map: plaque(photo.caption) }));
      pl.position.set(0, -h / 2 - 0.3, 0.04); g.add(pl);
    }
    scene.add(g);
  }
  function hangGallery(r) {
    var s = r.side, P = r.walls || [];
    var bx = s * 9.96, fz = r.z - 3.16, nz = r.z + 3.16, cxw = s * 2.14;
    var slots = [
      [bx, 1.9, r.z, -s * Math.PI / 2, 2.0, 1.5],
      [bx, 1.85, r.z - 2.15, -s * Math.PI / 2, 1.6, 1.2],
      [bx, 1.85, r.z + 2.15, -s * Math.PI / 2, 1.6, 1.2],
      [s * 4.3, 1.85, fz, 0, 1.6, 1.2],
      [s * 7.7, 1.85, fz, 0, 1.6, 1.2],
      [s * 4.3, 1.85, nz, Math.PI, 1.6, 1.2],
      [s * 7.7, 1.85, nz, Math.PI, 1.6, 1.2],
      [cxw, 1.85, r.z - 2.2, s * Math.PI / 2, 1.3, 1.0]
    ];
    var vs = r.video && hangScreen(r.video, r, bx, 1.95, r.z, -s * Math.PI / 2, 2.4) ? 1 : 0;
    P.slice(0, 8 - vs).forEach(function (p, i) { var sl = slots[i + vs]; hangPicture(sl[0], sl[1], sl[2], sl[3], sl[4], sl[5], p, i); });
  }


  /* ---------- Video screens: on a room's back wall and on the corridor walls ---------- */
  var vscreens = [], vidHits = [], videoOpen = false;
  function videoInfo(v) {
    if (!v) return null;
    var u = String(v.url || "").trim(), l = String(v.link || "").trim();
    if (u) return { kind: "file", src: u };
    var m = l.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/i);
    if (m) return { kind: "embed", src: "https://www.youtube-nocookie.com/embed/" + m[1] + "?autoplay=1&rel=0&playsinline=1" };
    m = l.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
    if (m) return { kind: "embed", src: "https://player.vimeo.com/video/" + m[1] + "?autoplay=1" };
    if (/^https?:\/\/\S+\.(mp4|webm|mov|m4v|ogg)(\?\S*)?$/i.test(l)) return { kind: "file", src: l };
    return null;
  }
  function screenFace(caption) {
    var c = document.createElement("canvas"); c.width = 640; c.height = 360; var x = c.getContext("2d");
    var g = x.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, "#1b1510"); g.addColorStop(1, "#33271a"); x.fillStyle = g; x.fillRect(0, 0, 640, 360);
    x.fillStyle = "rgba(255,226,176,0.92)"; x.beginPath(); x.arc(320, 140, 54, 0, 6.283); x.fill();
    x.fillStyle = "#2a1f15"; x.beginPath(); x.moveTo(302, 110); x.lineTo(302, 170); x.lineTo(350, 140); x.closePath(); x.fill();
    x.textAlign = "center"; x.textBaseline = "middle";
    if (caption) { x.fillStyle = "#fff1d6"; x.font = "500 30px 'Playfair Display', Georgia, serif"; x.fillText(caption.length > 36 ? caption.slice(0, 34) + "…" : caption, 320, 252); }
    x.fillStyle = "rgba(255,226,176,0.6)"; x.font = "400 22px system-ui, sans-serif"; x.fillText("Tap to watch", 320, 312);
    var t = new THREE.CanvasTexture(c); texList.push(t); return t;
  }
  function hangScreen(def, owner, px, py, pz, rotY, w) {
    var info = videoInfo(def); if (!info) return false;
    var h = w * 9 / 16, g = new THREE.Group(); g.position.set(px, py, pz); g.rotation.y = rotY;
    g.add(mk(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.08), frameMat));
    var gl = mk(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.09), goldMat); gl.position.z = -0.002; g.add(gl);
    var mat = new THREE.MeshBasicMaterial({ map: screenFace(def.caption) });
    var scr = mk(new THREE.PlaneGeometry(w, h), mat); scr.position.z = 0.05; g.add(scr);
    var lamp = mk(new THREE.BoxGeometry(Math.min(0.8, w * 0.4), 0.03, 0.08), lampMat); lamp.position.set(0, h / 2 + 0.2, 0.06); g.add(lamp);
    var hit = mk(new THREE.PlaneGeometry(w + 0.3, h + 0.3), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    hit.position.z = 0.08; hit.userData.video = def; g.add(hit); vidHits.push(hit);
    vscreens.push({ info: info, mat: mat, owner: owner, x: px, z: pz, video: null });
    scene.add(g); return true;
  }
  function startVideo(v) {
    var el = document.createElement("video");
    el.crossOrigin = "anonymous"; el.muted = true; el.loop = true; el.playsInline = true; el.setAttribute("playsinline", ""); el.preload = "auto"; el.src = v.info.src;
    el.addEventListener("loadeddata", function () {
      if (!alive) return;
      var vt = new THREE.VideoTexture(el); vt.minFilter = THREE.LinearFilter; vt.magFilter = THREE.LinearFilter;
      v.mat.map = vt; v.mat.needsUpdate = true;
      try { if (el.paused) el.currentTime = 0.05; } catch (e) {}
    });
    v.video = el; try { el.load(); } catch (e) {}
  }
  function videoTick() {
    var best = null, bd = 1e9;
    for (var i = 0; i < vscreens.length; i++) {
      var v = vscreens[i]; if (v.info.kind !== "file") continue;
      var d = Math.hypot(v.x - state.x, v.z - state.z);
      if (d < 14 && !v.video && !(v.owner && isLocked(v.owner))) startVideo(v);
      if (d < bd && d < 7.5 && !(v.owner && isLocked(v.owner)) && !videoOpen && started) { bd = d; best = v; }
    }
    for (var k = 0; k < vscreens.length; k++) {
      var s = vscreens[k]; if (!s.video) continue;
      if (s === best) { if (s.video.paused) { var pr = s.video.play(); if (pr && pr.catch) pr.catch(function () {}); } }
      else if (!s.video.paused) s.video.pause();
    }
  }
  function openVideo(def) {
    var info = videoInfo(def); if (!info) return;
    var box = $("vidBox"); box.innerHTML = ""; var el;
    if (info.kind === "file") { el = document.createElement("video"); el.src = info.src; el.controls = true; el.autoplay = true; el.playsInline = true; el.setAttribute("playsinline", ""); }
    else { el = document.createElement("iframe"); el.src = info.src; el.allow = "autoplay; fullscreen; picture-in-picture"; el.allowFullscreen = true; el.title = def.caption || "Video"; el.setAttribute("referrerpolicy", "strict-origin-when-cross-origin"); }
    box.appendChild(el);
    $("vidCap").textContent = def.caption || "";
    vscreens.forEach(function (s) { if (s.video && !s.video.paused) s.video.pause(); });
    $("vid").hidden = false; videoOpen = true; velF = 0; velY = 0;
  }
  function closeVideo() { var box = $("vidBox"); if (box) box.innerHTML = ""; var v = $("vid"); if (v) v.hidden = true; videoOpen = false; }
  (content.corridorVideos || []).forEach(function (cv2) {
    var slots = [[-1.84, -16.5, Math.PI / 2], [1.84, -23.5, -Math.PI / 2], [1.84, -37, -Math.PI / 2], [-1.84, -44.5, Math.PI / 2]], sl = slots[cv2.slot];
    if (sl) hangScreen(cv2.video, null, sl[0], 1.55, sl[1], sl[2], 1.7);
  });

  var ticking = [];
  ROOMS.forEach(function (r) {
    var s = r.side, col = new THREE.Color(r.color);
    var tint = col.clone().lerp(new THREE.Color(0xffffff), 0.25).getHex();
    var wm = flatPaint(tint, 0.22, true);
    var w = 8, d = 6.4, h = 3.8, cx = s * 6;
    var fl = mk(new THREE.PlaneGeometry(w, d), flatPaint(col.clone().multiplyScalar(0.7).getHex(), 0.22)); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0, r.z); scene.add(fl);
    var ce = mk(new THREE.PlaneGeometry(w, d), wm); ce.rotation.x = Math.PI / 2; ce.position.set(cx, h, r.z); scene.add(ce);
    var bk = mk(new THREE.PlaneGeometry(d, h), wm); bk.rotation.y = Math.PI / 2; bk.position.set(s * 10, h / 2, r.z); scene.add(bk);
    [-1, 1].forEach(function (k) {
      var sw = mk(new THREE.PlaneGeometry(w, h), wm); sw.position.set(cx, h / 2, r.z + k * d / 2); scene.add(sw);
    });
    hangGallery(r);
    var pl = new THREE.PointLight(r.color, 1.3, 13); pl.position.set(s * 6.2, 3.1, r.z); scene.add(pl);
    var obj = B[r.kind](r.color, s);
    obj.position.set(s * 6.4, 0, r.z); scene.add(obj);
    ticking.push({ z: r.z, obj: obj });
  });

  /* ---------- Dustbins ---------- */
  var binPos = [], binHits = [], binRay = new THREE.Raycaster(), binNdc = new THREE.Vector2();
  function binLabel(title, z) {
    return neonSign({ w: 1.5, z: z, phase: z * 0.41, glow: "#ffb347", prefixColor: "#ffe2b0", prefix: "BIN", prefixFont: "700 30px system-ui, sans-serif",
      x0: 108, font: "500 31px 'Playfair Display', Georgia, serif", color: "#fff1d6", text: title });
  }
  BINS.forEach(function (b, i) {
    var x = b.side * 1.38, g = new THREE.Group(), papers = [];
    g.position.set(x, 0, b.z);
    var shell = mk(new THREE.CylinderGeometry(0.3, 0.23, 0.8, 18, 1, true), new THREE.MeshLambertMaterial({ color: 0x4b5b66, emissive: 0x24343e, emissiveIntensity: 0.6, side: THREE.DoubleSide }));
    shell.position.y = 0.4; g.add(shell);
    var bottom = mk(new THREE.CircleGeometry(0.23, 18), lam(0x1d262c)); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.01; g.add(bottom);
    var rim = mk(new THREE.TorusGeometry(0.3, 0.022, 8, 32), basic(0xffe2b0)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.8; g.add(rim);
    var band = mk(new THREE.TorusGeometry(0.27, 0.012, 6, 28), basic(0x8aa0ad)); band.rotation.x = Math.PI / 2; band.position.y = 0.42; g.add(band);
    var lid = mk(new THREE.CylinderGeometry(0.31, 0.31, 0.035, 18), lam(0x5d707c, 0x24343e, 0.5)); lid.position.set(b.side * 0.45, 0.42, 0.05); lid.rotation.z = b.side * 1.25; g.add(lid);
    for (var k = 0; k < 8; k++) {
      var inside = k < 5, a = k * 1.3;
      var pp = mk(new THREE.IcosahedronGeometry(0.075 + (k % 3) * 0.02, 0), lam(0xf2ead8, 0xffe2b0, 0.35));
      pp.position.set(inside ? Math.cos(a) * 0.12 : Math.cos(a) * 0.5, inside ? 0.86 + (k % 2) * 0.07 : 0.08, inside ? Math.sin(a) * 0.12 : Math.sin(a) * 0.5);
      pp.userData.y = pp.position.y; papers.push(pp); g.add(pp);
    }
    var ring = floorRing(0xffe2b0, 0.55); g.add(ring);
    var lab = binLabel(b.title, b.z); lab.position.set(b.side * 0.48, 2.6, 0); lab.rotation.y = b.side < 0 ? Math.PI / 2 : -Math.PI / 2; g.add(lab);
    var hit = mk(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.y = 0.8; hit.userData.bin = i; g.add(hit); binHits.push(hit);
    g.tick = function (t) {
      papers.forEach(function (p, k) { p.rotation.y = t * 0.4 + k; p.position.y = p.userData.y + Math.sin(t * 1.6 + k) * 0.015; });
      ring.material.opacity = 0.45 + Math.sin(t * 2 + i) * 0.25;
    };
    scene.add(g); binPos.push({ x: x, z: b.z }); ticking.push({ z: b.z, obj: g });
  });

  /* ---------- The subscribers-only door ---------- */
  var lockGates = [];
  ROOMS.forEach(function (r) {
    if (!isLocked(r)) return;
    var g = new THREE.Group(), face = r.side < 0 ? Math.PI / 2 : -Math.PI / 2;
    var panel = mk(new THREE.PlaneGeometry(2.3, 2.5), new THREE.MeshBasicMaterial({ color: 0x14100c, transparent: true, opacity: 0.86, side: THREE.DoubleSide }));
    panel.position.set(r.side * 1.93, 1.3, r.z); panel.rotation.y = face; g.add(panel);
    var sg = neonSign({ w: 1.9, z: r.z, phase: 2.1, glow: "#ffb347", prefixColor: "#ffe2b0", prefix: "KEY", prefixFont: "700 30px system-ui, sans-serif",
      x0: 128, font: "600 30px system-ui, sans-serif", color: "#fff1d6", text: "SUBSCRIBERS ONLY" });
    sg.position.set(r.side * 1.86, 1.3, r.z); sg.rotation.y = face; g.add(sg);
    var hit = mk(new THREE.PlaneGeometry(2.4, 2.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    hit.position.set(r.side * 1.84, 1.3, r.z); hit.rotation.y = face; hit.userData.gate = true; hit.userData.room = r; g.add(hit); binHits.push(hit);
    scene.add(g); lockGates.push({ group: g, hit: hit, room: r });
  });

  /* ---------- Cartoon selves: the habits arrested at each dustbin, and the new self standing on the old one at the end ---------- */
  var makeOfficer = null, makeHostess = null;
  (function cartoonSelves() {
    function hexNum(s, d) { var n = parseInt(String(s || "").replace("#", ""), 16); return isNaN(n) ? d : n; }
    function hexCss(n) { return "#" + n.toString(16).padStart(6, "0"); }
    function inkFor(n) { var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? "#1a1206" : "#f4ead6"; }
    var F = content.figures, SKIN = hexNum(F.skin, 0x7a4a2a), HAIR = hexNum(F.hair, 0x1a120c), SHIRT = hexNum(F.shirt, 0x8a8378), V = THREE.Vector3;
    var mSkin = lam(SKIN, 0x2a1608, 0.3), mHair = lam(HAIR, 0x000000, 0), mDark = lam(0x2a2118, 0x120d08, 0.35),
        mPants = lam(0x3b3128, 0x1a140e, 0.3), mShoe = lam(0x15110d), mMetal = lam(0x4a4f55, 0x1a1d20, 0.5),
        mWhite = basic(0xffffff), mBlack = basic(0x0b0806), mSweat = basic(0x9fd7ee);
    function limb(a, b, w, mat) {
      var m = mk(new THREE.BoxGeometry(w, w, a.distanceTo(b)), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); return m;
    }
    function shirtMats(bg, fg, text, face) {
      var c = document.createElement("canvas"); c.width = c.height = 256;
      var x = c.getContext("2d"); x.fillStyle = bg; x.fillRect(0, 0, 256, 256);
      x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle";
      var size = 64; x.font = "700 " + size + "px system-ui, sans-serif";
      while (x.measureText(text).width > 228 && size > 16) { size -= 2; x.font = "700 " + size + "px system-ui, sans-serif"; }
      x.fillText(text, 128, 132);
      var tex = new THREE.CanvasTexture(c), col = new THREE.Color(bg).getHex();
      var base = lam(col, col, 0.15);
      var lab = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 });
      var a = [base, base, base, base, base, base]; a[face] = lab; return a;
    }
    function head(g, x, y, z, mood) {
      var h = new THREE.Group(); h.position.set(x, y, z); g.add(h);
      h.add(mk(new THREE.SphereGeometry(0.21, 18, 14), mSkin));
      var hair = mk(new THREE.SphereGeometry(0.222, 18, 10), mHair); hair.scale.y = 0.6; hair.position.set(0, 0.1, -0.015); h.add(hair);
      var es = mood === "scared" ? 0.065 : 0.05;
      [-1, 1].forEach(function (s) {
        var e = mk(new THREE.SphereGeometry(es, 10, 8), mWhite); e.position.set(s * 0.08, 0.03, 0.19); h.add(e);
        var p = mk(new THREE.SphereGeometry(0.026, 8, 6), mBlack); p.position.set(s * 0.08, 0.03, 0.19 + es * 0.8); h.add(p);
        var br = mk(new THREE.BoxGeometry(0.08, 0.016, 0.016), mHair); br.position.set(s * 0.08, 0.1, 0.19);
        br.rotation.z = mood === "scared" ? -s * 0.45 : s * 0.15; h.add(br);
      });
      if (mood === "scared") {
        var mo = mk(new THREE.SphereGeometry(0.035, 8, 6), mBlack); mo.scale.set(0.9, 1.3, 0.5); mo.position.set(0, -0.08, 0.19); h.add(mo);
        var dr = mk(new THREE.SphereGeometry(0.035, 8, 6), mSweat); dr.scale.y = 1.5; dr.position.set(0.2, 0.1, 0.06); h.add(dr);
      } else {
        var sm = mk(new THREE.TorusGeometry(0.07, 0.013, 6, 16, Math.PI), mBlack); sm.rotation.z = Math.PI; sm.position.set(0, -0.03, 0.19); h.add(sm);
      }
    }
    function shoe(g, x, y, z) { var m = mk(new THREE.BoxGeometry(0.15, 0.08, 0.26), mShoe); m.position.set(x, y, z); g.add(m); }
    function hand(g, p) { var m = mk(new THREE.SphereGeometry(0.07, 8, 6), mSkin); m.position.copy(p); g.add(m); }

    function kneeler(label) {
      var g = new THREE.Group();
      [-1, 1].forEach(function (s) {
        var hip = new V(s * 0.1, 0.46, -0.02), knee = new V(s * 0.12, 0.07, 0.04), foot = new V(s * 0.12, 0.07, -0.42);
        g.add(limb(hip, knee, 0.15, mPants)); g.add(limb(knee, foot, 0.14, mPants));
        var sh = mk(new THREE.BoxGeometry(0.15, 0.08, 0.2), mShoe); sh.position.set(s * 0.12, 0.05, -0.5); g.add(sh);
        var sho = new V(s * 0.27, 0.95, 0), el = new V(s * 0.42, 1.12, 0.04), ha = new V(s * 0.36, 1.42, 0.08);
        g.add(limb(sho, el, 0.11, mSkin)); g.add(limb(el, ha, 0.1, mSkin)); hand(g, ha);
      });
      var torso = mk(new THREE.BoxGeometry(0.46, 0.55, 0.26), shirtMats(hexCss(SHIRT), inkFor(SHIRT), label, 4)); torso.position.set(0, 0.74, 0); g.add(torso);
      head(g, 0, 1.26, 0.02, "scared");
      return g;
    }
    function officer() {
      var g = new THREE.Group();
      [-1, 1].forEach(function (s) { g.add(limb(new V(s * 0.1, 0.78, 0), new V(s * 0.1, 0.06, 0), 0.15, mDark)); shoe(g, s * 0.1, 0.04, 0.04); });
      var torso = mk(new THREE.BoxGeometry(0.46, 0.62, 0.26), mDark); torso.position.set(0, 1.09, 0); g.add(torso);
      var belt = mk(new THREE.BoxGeometry(0.48, 0.06, 0.28), mMetal); belt.position.set(0, 0.8, 0); g.add(belt);
      var hd = mk(new THREE.SphereGeometry(0.2, 14, 10), mDark); hd.position.set(0, 1.62, 0); g.add(hd);
      var cap = mk(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), mDark); cap.position.set(0, 1.77, 0); g.add(cap);
      var brim = mk(new THREE.BoxGeometry(0.3, 0.02, 0.18), mDark); brim.position.set(0, 1.72, 0.17); g.add(brim);
      var grip = new V(0.12, 1.3, 0.52);
      g.add(limb(new V(0.27, 1.3, 0), grip, 0.1, mDark)); g.add(limb(new V(-0.27, 1.28, 0), grip, 0.1, mDark));
      var body = mk(new THREE.BoxGeometry(0.06, 0.1, 0.2), mMetal); body.position.set(0.12, 1.33, 0.62); g.add(body);
      var barrel = mk(new THREE.BoxGeometry(0.035, 0.035, 0.2), mMetal); barrel.position.set(0.12, 1.35, 0.77); g.add(barrel);
      return g;
    }
    function oldSelf() {
      var g = new THREE.Group();
      var torso = mk(new THREE.BoxGeometry(0.42, 0.2, 0.55), shirtMats("#8a8378", "#f4ead6", F.oldLabel, 2)); torso.position.set(0.15, 0.13, -0.38); g.add(torso);
      [-1, 1].forEach(function (s) {
        g.add(limb(new V(0.15 + s * 0.1, 0.1, -0.7), new V(0.15 + s * 0.12, 0.08, -1.3), 0.14, mPants));
        g.add(limb(new V(0.15 + s * 0.22, 0.13, -0.18), new V(0.15 + s * 0.5, 0.1, 0.12), 0.1, mSkin));
      });
      head(g, 0.15, 0.17, 0.3, "scared");
      return g;
    }
    function newSelf() {
      var g = new THREE.Group(), gold = "#e0a02a";
      var hipL = new V(-0.12, 0.95, -0.1), hipR = new V(0.12, 0.95, -0.1);
      g.add(limb(hipL, new V(-0.2, 0.5, -0.2), 0.16, mPants)); g.add(limb(new V(-0.2, 0.5, -0.2), new V(-0.3, 0.07, -0.25), 0.15, mPants)); shoe(g, -0.3, 0.04, -0.2);
      g.add(limb(hipR, new V(0.18, 0.68, 0.28), 0.16, mPants)); g.add(limb(new V(0.18, 0.68, 0.28), new V(0.15, 0.42, 0.3), 0.15, mPants)); shoe(g, 0.15, 0.38, 0.33);
      var torso = mk(new THREE.BoxGeometry(0.5, 0.6, 0.28), shirtMats(gold, "#1a1206", F.newLabel, 4)); torso.position.set(0, 1.25, -0.1); g.add(torso);
      var el = new V(0.5, 1.5, -0.1), fist = new V(0.5, 1.9, -0.05);
      g.add(limb(new V(0.3, 1.45, -0.1), el, 0.12, mSkin)); g.add(limb(el, fist, 0.11, mSkin)); hand(g, fist);
      var el2 = new V(-0.5, 1.2, -0.1), hp = new V(-0.3, 1.0, -0.05);
      g.add(limb(new V(-0.3, 1.45, -0.1), el2, 0.12, mSkin)); g.add(limb(el2, hp, 0.11, mSkin)); hand(g, hp);
      head(g, 0, 1.76, -0.08, "happy");
      return g;
    }

    /* One arrested habit at each dustbin: the figure kneels with hands up, an officer aims at him. The label is on his shirt. */
    
    function hostess() {
      var g = new THREE.Group(), mSkirt = lam(0x7a1f2b, 0x2a0a10, 0.3), mBlouse = lam(0xf4ead6, 0x6a604e, 0.3);
      [-1, 1].forEach(function (s) { g.add(limb(new V(s * 0.08, 0.62, 0), new V(s * 0.08, 0.06, 0), 0.11, mSkin)); shoe(g, s * 0.08, 0.04, 0.04); });
      var skirt = mk(new THREE.CylinderGeometry(0.2, 0.3, 0.5, 14), mSkirt); skirt.position.set(0, 0.8, 0); g.add(skirt);
      var torso = mk(new THREE.BoxGeometry(0.4, 0.5, 0.22), mBlouse); torso.position.set(0, 1.3, 0); g.add(torso);
      var sash = mk(new THREE.BoxGeometry(0.42, 0.07, 0.24), mSkirt); sash.position.set(0, 1.08, 0); g.add(sash);
      head(g, 0, 1.75, 0.0, "happy");
      var bun = mk(new THREE.SphereGeometry(0.1, 10, 8), mHair); bun.position.set(0, 1.98, -0.1); g.add(bun);
      var s1 = new V(0.22, 1.5, 0), e1 = new V(0.42, 1.66, 0.05), h1 = new V(0.5, 1.92, 0.05);
      g.add(limb(s1, e1, 0.09, mSkin)); g.add(limb(e1, h1, 0.08, mSkin)); hand(g, h1);
      var s2 = new V(-0.22, 1.5, 0), h2 = new V(-0.3, 1.05, 0.06);
      g.add(limb(s2, h2, 0.09, mSkin)); hand(g, h2);
      return g;
    }
    makeHostess = hostess;
    makeOfficer = officer;
    BINS.forEach(function (b, i) {
      var x = b.side * 1.45, zo = b.z - 0.6, zk = b.z - 1.8;
      var k = kneeler(b.word); k.position.set(x, 0, zk); scene.add(k);
      var o = officer(); o.position.set(x, 0, zo); o.rotation.y = Math.PI; scene.add(o);
      binPos.push({ x: x, z: zo }, { x: x, z: zk });
      k.tick = function (t) { k.position.y = Math.abs(Math.sin(t * 9 + i)) * 0.006; };
      ticking.push({ z: zk, obj: k });
    });

    /* On the top stair of the Ambitions room: the new self holding a trophy. */
    function triumphant() {
      var g = new THREE.Group(), gold = "#e0a02a";
      [-1, 1].forEach(function (s) { g.add(limb(new V(s * 0.1, 0.52, 0), new V(s * 0.11, 0.07, 0), 0.15, mPants)); shoe(g, s * 0.11, 0.04, 0.04);
        var sho = new V(s * 0.3, 1.05, 0), el = new V(s * 0.38, 1.32, 0.03), ha = new V(s * 0.14, 1.66, 0.06);
        g.add(limb(sho, el, 0.12, mSkin)); g.add(limb(el, ha, 0.11, mSkin)); hand(g, ha); });
      var torso = mk(new THREE.BoxGeometry(0.5, 0.6, 0.28), shirtMats(gold, "#1a1206", F.newLabel, 4)); torso.position.set(0, 0.82, 0); g.add(torso);
      head(g, 0, 1.34, 0.02, "happy");
      var mGold = lam(0xe8b030, 0x6b4a08, 0.7), cup = new THREE.Group(); cup.position.set(0, 1.74, 0.06);
      var bowl = mk(new THREE.CylinderGeometry(0.17, 0.09, 0.24, 18), mGold); bowl.position.y = 0.2; cup.add(bowl);
      var stem = mk(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10), mGold); stem.position.y = 0.02; cup.add(stem);
      var base = mk(new THREE.BoxGeometry(0.2, 0.04, 0.2), mGold); base.position.y = -0.05; cup.add(base);
      [-1, 1].forEach(function (s) { var hd = mk(new THREE.TorusGeometry(0.07, 0.015, 6, 14), mGold); hd.position.set(s * 0.19, 0.22, 0); cup.add(hd); });
      g.add(cup); g.userData.cup = cup;
      return g;
    }
    if (AMB) {
      var tri = triumphant(); tri.scale.setScalar(0.75);
      tri.position.set(AMBS * 1.8, 2.1, 0); tri.rotation.y = -AMBS * Math.PI / 2; AMB.add(tri);
      AMB.userData.trophy = tri.userData.cup;
      var tl = new THREE.PointLight(0xffd9a0, 0.9, 5); tl.position.set(AMBS * 1.2, 3.3, 0); AMB.add(tl);
    }

    /* At the very end: the new self stands over the old self. */
    var MZ = -67.2, mon = new THREE.Group(); mon.position.set(0, 0, MZ);
    var old = oldSelf(), nw = newSelf(); mon.add(old); mon.add(nw);
    mon.add(floorRing(0xe8a43a, 1.5));
    scene.add(mon);
    var ml = new THREE.PointLight(0xffd9a0, 1.1, 8); ml.position.set(0, 2.8, MZ + 1.2); scene.add(ml);
    binPos.push({ x: 0, z: MZ }, { x: 0, z: MZ - 0.7 }, { x: 0, z: MZ - 1.4 });
    mon.tick = function (t) { old.position.x = Math.sin(t * 11) * 0.004; nw.position.y = Math.sin(t * 1.6) * 0.012; };
    ticking.push({ z: MZ, obj: mon });
  })();

  /* ---------- Drifting spores and traveling signals ---------- */
  var N = 420, ppos = new Float32Array(N * 3), pspd = new Float32Array(N);
  for (var i = 0; i < N; i++) { ppos[i * 3] = (Math.random() - 0.5) * 3.4; ppos[i * 3 + 1] = Math.random() * 3.4; ppos[i * 3 + 2] = -Math.random() * 72; pspd[i] = 0.03 + Math.random() * 0.08; }
  var pgeo = new THREE.BufferGeometry(); pgeo.setAttribute("position", new THREE.BufferAttribute(ppos, 3));
  var sporeMat = new THREE.PointsMaterial({ size: 0.07, map: sprite, color: 0xf3e6c8, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
  scene.add(new THREE.Points(pgeo, sporeMat));

  var PN = 80, sp = new Float32Array(PN * 3), sc = new Float32Array(PN * 3), sv = new Float32Array(PN);
  for (var q = 0; q < PN; q++) {
    var side = Math.random() < 0.5 ? -1 : 1, onWall = Math.random() < 0.55;
    sp[q * 3] = onWall ? side * 1.82 : (Math.random() - 0.5) * 3.2;
    sp[q * 3 + 1] = onWall ? 0.3 + Math.random() * 3 : 3.46;
    sp[q * 3 + 2] = -Math.random() * 72;
    sv[q] = (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 3.5);
    var warm = sp[q * 3] < 0; sc[q * 3] = warm ? 1 : 0.6; sc[q * 3 + 1] = warm ? 0.72 : 0.78; sc[q * 3 + 2] = warm ? 0.33 : 0.85;
  }
  var sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute("position", new THREE.BufferAttribute(sp, 3)); sgeo.setAttribute("color", new THREE.BufferAttribute(sc, 3));
  var sigMat = new THREE.PointsMaterial({ size: 0.2, map: sprite, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  scene.add(new THREE.Points(sgeo, sigMat));

  
  /* The stage follows the site theme: warm dark brown in dark mode, site cream in light mode. */
  function stageTheme() {
    var light = false;
    try { var cl = document.documentElement.classList; light = cl.contains("light") || (!cl.contains("dark") && window.matchMedia("(prefers-color-scheme: light)").matches); } catch (e) {}
    var bg = light ? 0xfaf6ee : 0x110c08, blend = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    renderer.setClearColor(bg, 1); scene.fog.color.setHex(bg);
    ADD.forEach(function (m) { m.blending = blend; m.needsUpdate = true; });
    sporeMat.blending = blend; sporeMat.color.setHex(light ? 0x9f6200 : 0xf3e6c8); sporeMat.needsUpdate = true;
    sigMat.blending = blend; sigMat.needsUpdate = true;
    ambient.intensity = light ? 1.0 : 0.75; hemi.intensity = light ? 0.7 : 0.45;
    /* Walls: deep and warm at night, a softened cream by day, never glaring white. */
    var k = light ? 0.8 : 0.5;
    paintReg.forEach(function (p) { var c = new THREE.Color(p.tint).multiplyScalar(k); p.m.color.copy(c); p.m.emissive.copy(c); p.m.emissiveIntensity = p.glow * (light ? 0.6 : 0.8); });
  }
  stageTheme();
  var themeObs = new MutationObserver(stageTheme); themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] }); cleanups.push(function () { themeObs.disconnect(); });
  try { var themeMq = window.matchMedia("(prefers-color-scheme: light)"); themeMq.addEventListener("change", stageTheme); cleanups.push(function () { themeMq.removeEventListener("change", stageTheme); }); } catch (e) {}

  /* ---------- Movement: where the visitor may stand ---------- */
  function allowed(x, z) {
    var ax = Math.abs(x);
    if (z > 1 || z < -70.6) return false;
    for (var bi = 0; bi < binPos.length; bi++) { if (Math.hypot(x - binPos[bi].x, z - binPos[bi].z) < 0.55) return false; }
    if (ax <= 1.55) return true;
    for (var i = 0; i < NR; i++) {
      var r = ROOMS[i];
      if ((x < 0 ? -1 : 1) !== r.side) continue;
      if (isLocked(r)) continue;
      var dz = Math.abs(z - r.z);
      if (ax <= 2.5 && dz <= 0.95) return true;
      if (ax >= 2.3 && ax <= 9.5 && dz <= 2.8) return true;
    }
    return false;
  }
  function zoneAt(x, z) {
    if (Math.abs(x) > 2.3) {
      for (var i = 0; i < NR; i++) {
        var r = ROOMS[i];
        if ((x < 0 ? -1 : 1) === r.side && Math.abs(z - r.z) <= 3.0) return i;
      }
      return -1;
    }
    return z < -61 ? NR : -1;
  }

  var state = { x: 0, z: -1, yaw: 0 };
  var token = 0, moving = false;
  function cancelAuto() { token++; moving = false; }
  function moveForward(d) {
    if (!d) return false;
    var nx = state.x - Math.sin(state.yaw) * d, nz = state.z - Math.cos(state.yaw) * d;
    if (allowed(nx, nz)) { state.x = nx; state.z = nz; return true; }
    if (allowed(nx, state.z)) { state.x = nx; return true; }
    if (allowed(state.x, nz)) { state.z = nz; return true; }
    return false;
  }

  /* ---------- Input: swipe up/down to walk, sideways to turn, pinch to zoom ---------- */
  var velF = 0, velY = 0, keys = {}, tapMoved = 0, tapT = 0;
  function tapAt(e) {
    var rect = cv.getBoundingClientRect();
    binNdc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    binRay.setFromCamera(binNdc, camera);
    var hits = binRay.intersectObjects(binHits.concat(vidHits), false);
    if (hits.length && hits[0].distance < 9) { var ho = hits[0].object; if (ho.userData.video) openVideo(ho.userData.video); else if (ho.userData.gate) openGate("room", ho.userData.room); else openBin(ho.userData.bin); }
  }
  var cv = renderer.domElement, ptrs = new Map(), pinch0 = 0, zoom0 = 1, dragging = false, lastT = 0;
  function setZoom(z) { zoom = clamp(z, 0.75, 2.4); camera.fov = baseFov / zoom; camera.updateProjectionMatrix(); }
  cv.addEventListener("pointerdown", function (e) {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) { tapMoved = 0; tapT = performance.now(); }
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    if (ptrs.size === 2) {
      var a = Array.from(ptrs.values()); pinch0 = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); zoom0 = zoom; dragging = false;
    } else { dragging = true; lastT = performance.now(); velF = 0; velY = 0; }
  });
  cv.addEventListener("pointermove", function (e) {
    var p = ptrs.get(e.pointerId); if (!p || frozen) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; tapMoved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 2) {
      var a = Array.from(ptrs.values()), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      if (pinch0 > 0) setZoom(zoom0 * (d / pinch0));
      return;
    }
    if (!dragging) return;
    cancelAuto();
    var now = performance.now(), dt = Math.max(0.008, (now - lastT) / 1000); lastT = now;
    var df = -dy * 0.014, dyaw = dx * 0.0045;
    moveForward(df); state.yaw += dyaw;
    velF = clamp(velF * 0.6 + (df / dt) * 0.4, -5, 5); velY = clamp(velY * 0.6 + (dyaw / dt) * 0.4, -3, 3);
  });
  function release(e) {
    if (e.type === "pointerup" && ptrs.size === 1 && tapMoved < 8 && performance.now() - tapT < 450) tapAt(e);
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch0 = 0;
    if (ptrs.size === 0) dragging = false;
    else if (ptrs.size === 1) { dragging = true; lastT = performance.now(); velF = 0; velY = 0; }
  }
  cv.addEventListener("pointerup", release); cv.addEventListener("pointercancel", release);
  cv.addEventListener("wheel", function (e) {
    e.preventDefault();
    if (frozen) return;
    if (e.ctrlKey) { setZoom(zoom * Math.exp(-e.deltaY * 0.01)); return; }
    cancelAuto();
    velF = clamp(velF + clamp(e.deltaY, -120, 120) * 0.04, -6, 6);
    velY = clamp(velY - e.deltaX * 0.01, -3, 3);
  }, { passive: false });
  listen(window, "keydown", function (e) {
    if (frozen) return;
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
    if (videoOpen) { if (e.key === "Escape") closeVideo(); return; }
    if (!$("bin").hidden && e.key === "Escape") { closeBin(); return; }
    if (!textview.hidden) { if (e.key === "Escape") showText(false); return; }
    var k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].indexOf(k) >= 0) { keys[k] = true; cancelAuto(); e.preventDefault(); }
    else if (k === "n" || k === "pagedown") { e.preventDefault(); go(nextIdx()); }
    else if (k === "p" || k === "pageup") { e.preventDefault(); go(prevIdx()); }
    else if (k === "+" || k === "=") setZoom(zoom * 1.15);
    else if (k === "-") setZoom(zoom / 1.15);
  });
  listen(window, "keyup", function (e) { delete keys[e.key.toLowerCase()]; });
  listen(window, "blur", function () { keys = {}; });

  /* ---------- Guided walk (slow, optional) ---------- */
  function pose(i) {
    if (i < 0) return { x: 0, z: -1, yaw: 0 };
    if (i >= NR) return { x: 0, z: -64, yaw: 0 };
    var r = ROOMS[i], face = r.side < 0 ? Math.PI / 2 : -Math.PI / 2;
    if (isLocked(r)) return { x: 0, z: r.z, yaw: face };
    return { x: r.side * 3.4, z: r.z, yaw: face };
  }
  function tween(s, my) {
    return new Promise(function (res) {
      var f = { x: state.x, z: state.z, yaw: state.yaw };
      var to = { x: s.x !== undefined ? s.x : f.x, z: s.z !== undefined ? s.z : f.z, yaw: s.yaw !== undefined ? f.yaw + norm(s.yaw - f.yaw) : f.yaw };
      var dist = Math.abs(to.x - f.x) + Math.abs(to.z - f.z) + Math.abs(to.yaw - f.yaw);
      if (dist < 0.02) { res(my === token); return; }
      var dur = Math.max(1, (s.d || 1) * (reduce ? 0.02 : 1) * 1000), t0 = performance.now();
      function step(now) {
        if (my !== token) { res(false); return; }
        var p = Math.min(1, (now - t0) / dur);
        var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        state.x = f.x + (to.x - f.x) * e; state.z = f.z + (to.z - f.z) * e; state.yaw = f.yaw + (to.yaw - f.yaw) * e;
        if (p < 1) requestAnimationFrame(step); else res(true);
      }
      requestAnimationFrame(step);
    });
  }
  function plan(Bp) {
    var steps = [];
    if (Math.abs(state.x) > 0.05) {
      steps.push({ yaw: state.x < 0 ? -Math.PI / 2 : Math.PI / 2, d: 1.2 });
      steps.push({ x: 0, d: 1.8 });
    }
    var dz = Bp.z - state.z;
    if (Math.abs(dz) > 0.05) {
      steps.push({ yaw: dz < 0 ? 0 : Math.PI, d: 1.2 });
      steps.push({ z: Bp.z, d: Math.max(1.5, Math.abs(dz) / 2.6) });
    }
    steps.push({ yaw: Bp.yaw, d: 1.2 });
    if (Math.abs(Bp.x) > 0.05) steps.push({ x: Bp.x, d: 2.2 });
    return steps;
  }
  async function go(idx) {
    if (frozen) return;
    idx = clamp(idx, -1, NR);
    var my = ++token; moving = true; velF = 0; velY = 0;
    var steps = plan(pose(idx));
    for (var i = 0; i < steps.length; i++) { var ok = await tween(steps[i], my); if (!ok) return; }
    moving = false;
    if (idx >= 0 && idx < NR && isLocked(ROOMS[idx])) openGate("room", ROOMS[idx]);
  }
  function nextIdx() {
    if (zone >= 0) return zone + 1 > NR ? -1 : zone + 1;
    for (var i = 0; i < NR; i++) if (ROOMS[i].z < state.z - 1) return i;
    return NR;
  }
  function prevIdx() {
    if (zone >= 0) return zone - 1;
    for (var i = NR - 1; i >= 0; i--) if (ROOMS[i].z > state.z + 1) return i;
    return -1;
  }

  /* ---------- UI ---------- */
  var intro = $("intro"), card = $("card"), body = $("body"), mapEl = $("map");
  var zone = -1, started = false, visited = {}, zoneTimer = 0, dots = [];
  ALL.forEach(function (r, i) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "dot"; b.title = r.exit ? r.name : r.code + " · " + r.name;
    b.setAttribute("aria-label", "Walk to " + b.title);
    b.style.setProperty("--c", css(r.color));
    b.style.left = (7 + i * (86 / 8)) + "%";
    b.style.top = r.exit ? "22px" : r.side < 0 ? "6px" : "38px";
    b.addEventListener("click", function () { go(i); });
    mapEl.appendChild(b); dots.push(b);
  });
  function paint() {
    dots.forEach(function (b, i) { b.classList.toggle("now", i === zone); b.classList.toggle("seen", !!visited[i] && i !== zone); });
    var r = zone >= 0 ? ALL[zone] : CORRIDOR;
    card.style.setProperty("--room", css(r.color));
    root.style.setProperty("--room", css(r.color));
  }
  var capTimer = 0;
  function showCaption(txt) { var c = $("rtitle"); if (!c || !started) return; c.textContent = txt; c.classList.add("show"); clearTimeout(capTimer); capTimer = setTimeout(function () { c.classList.remove("show"); }, 2600); }
  function fill(z) {
    var r = z >= 0 ? ALL[z] : CORRIDOR;
    $("eyebrow").textContent = r.corridor || r.exit ? r.hemi : r.code + " · " + r.hemi;
    $("title").textContent = r.name;
    $("place").textContent = r.place;
    $("text").textContent = r.text;
    $("meaning").textContent = r.meaning; $("meaning").hidden = !r.meaning;
    $("contact").hidden = !r.exit;
    var nl = z === NR ? ui.backToEntrance : ui.next, pl = z === 0 ? ui.toEntrance : ui.prev;
    $("next").setAttribute("aria-label", nl); $("next").title = nl; $("prev").setAttribute("aria-label", pl); $("prev").title = pl;
    card.classList.toggle("exit", !!r.exit);
    showCaption(r.name);
  }
  function swapCard() {
    clearTimeout(zoneTimer);
    body.classList.add("hide");
    zoneTimer = setTimeout(function () { fill(zone); body.classList.remove("hide"); }, reduce ? 0 : 260);
  }
  function checkZone() {
    var z = zoneAt(state.x, state.z);
    if (z === zone) return;
    zone = z; if (z >= 0) visited[z] = true;
    paint(); if (started) swapCard();
  }
  var enterBtn = $("enter"), enterLabel = cIntro.enter, preloadDone = false;
  function showPreload() {
    if (preloadDone || !enterBtn) return;
    if (imgDone >= imgTotal) { preloadDone = true; enterBtn.disabled = false; enterBtn.textContent = enterLabel; return; }
    enterBtn.disabled = true; enterBtn.textContent = "Preparing the corridor… " + Math.round(100 * imgDone / imgTotal) + "%";
  }
  showPreload();
  var preloadTimer = setTimeout(function () { if (!preloadDone) { preloadDone = true; enterBtn.disabled = false; enterBtn.textContent = enterLabel; } }, 25000);
  cleanups.push(function () { clearTimeout(preloadTimer); });
  $("vidClose").addEventListener("click", closeVideo);
  $("enter").addEventListener("click", function () {
    started = true; intro.hidden = true; card.hidden = false; $("navs").hidden = false; fill(zone); body.classList.remove("hide"); paint();
  });
  $("next").addEventListener("click", function () { go(nextIdx()); });
  $("prev").addEventListener("click", function () { go(prevIdx()); });
  function openBin(i) {
    var b = BINS[i], ul = $("binList");
    $("binTitle").textContent = b.title; ul.innerHTML = "";
    b.items.forEach(function (it, k) {
      var li = document.createElement("li"); li.style.setProperty("--i", k);
      var st = document.createElement("strong"); st.textContent = it.t;
      var sp = document.createElement("span"); sp.textContent = it.d;
      li.appendChild(st); li.appendChild(sp); ul.appendChild(li);
    });
    $("bin").hidden = false; velF = 0; velY = 0;
  }
  function closeBin() { $("bin").hidden = true; }
  $("binClose").addEventListener("click", closeBin);

  /* ---------- Subscribers-only door, time check and officers ---------- */
  var WARN_AT = 30, END_AT = 60; /* seconds inside the walk before the officers warn, then close it (subscribers have no limit) */
  var gateEl = $("gate"), gateMode = "", frozen = false, active = 0, lastInput = performance.now(), warned = false, noticeTimer = 0, helpers = [], lastPrompt = 0, gateRoom = null;
  function notice(txt, ms) { var n = $("notice"); if (!n) return; n.textContent = txt; n.hidden = false; clearTimeout(noticeTimer); noticeTimer = setTimeout(function () { n.hidden = true; }, ms || 7000); }
  function spawnOfficers(n, maker, dist) {
    maker = maker || makeOfficer; dist = dist || 2.6;
    if (!maker) return;
    var fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw), rx = Math.cos(state.yaw), rz = -Math.sin(state.yaw);
    for (var i = 0; i < n; i++) {
      var side = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      var ox = state.x + fx * dist + rx * side * 0.8, oz = state.z + fz * dist + rz * side * 0.8;
      var o = maker(); o.position.set(ox, 0, oz); o.rotation.y = Math.atan2(state.x - ox, state.z - oz);
      scene.add(o); helpers.push(o);
    }
  }
  function clearOfficers() { helpers.forEach(function (o) { scene.remove(o); }); helpers = []; }
  function nearLockGate() {
    for (var i = 0; i < lockGates.length; i++) { var rr = lockGates[i].room; if (Math.abs(state.z - rr.z) < 1.0 && Math.abs(state.x) > 1.0 && (state.x < 0 ? -1 : 1) === rr.side) return lockGates[i]; }
    return null;
  }
  function openGate(mode, rm) {
    if (!gateEl) return;
    gateMode = mode; gateRoom = rm || null; lastPrompt = performance.now();
    var room = mode === "room";
    $("gateEyebrow").textContent = room ? "Subscribers only" : "Time's up";
    $("gateTitle").textContent = room ? "This room opens for subscribers" : "Please subscribe first, then come back";
    $("gateText").textContent = room
      ? (gateRoom ? gateRoom.name : "This room") + " is kept for the people who follow along. Subscribe with your email and every door opens."
      : "Your free time inside my mind is up, so the officers are closing the walk. Subscribe with your email, and you can come back and stay as long as you like.";
    $("gateGo").textContent = room ? "Subscribe and open the doors" : "Subscribe and come back";
    $("gateLater").hidden = !room; $("gateClassic").hidden = room;
    $("gateMsg").textContent = "";
    gateEl.hidden = false; velF = 0; velY = 0;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function celebrate(idx) {
    var cur = $("curtain"); if (!cur) return;
    $("curtainTitle").textContent = "Congratulations!";
    $("curtainText").textContent = (idx >= 0 ? "You are a subscriber now. Welcome to " + ROOMS[idx].name + "." : "You are a subscriber now. Every room is open to you.") + " Two hostesses are waiting to welcome you.";
    cur.classList.add("down");
    await sleep(1300);
    if (idx >= 0) await Promise.all([go(idx), sleep(2600)]); else await sleep(2600);
    spawnOfficers(2, makeHostess, 1.7);
    cur.classList.remove("down");
    await sleep(16000);
    clearOfficers();
  }
  function onSubscribed() {
    if (subscribed) return;
    subscribed = true;
    var target = gateRoom ? ROOMS.indexOf(gateRoom) : -1, was = gateMode;
    lockGates.forEach(function (lg) { scene.remove(lg.group); var k = binHits.indexOf(lg.hit); if (k >= 0) binHits.splice(k, 1); });
    lockGates = [];
    gateEl.hidden = true; gateMode = ""; gateRoom = null;
    clearOfficers(); frozen = false; active = 0; warned = false;
    if (started && was !== "timeup") celebrate(target);
    else notice(was === "timeup" ? "Welcome back. Walk as long as you like." : "Every door is open. Welcome in.", 6000);
  }
  listen(window, "mk-subscribed", onSubscribed);
  $("gateForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var em = $("gateEmail").value.trim(), btn = $("gateGo");
    if (em.indexOf("@") < 1) { $("gateMsg").textContent = "Please enter a valid email."; return; }
    btn.disabled = true; $("gateMsg").textContent = "One moment…";
    hooks.subscribe(em).then(function () { btn.disabled = false; $("gateEmail").value = ""; onSubscribed(); },
      function () { btn.disabled = false; $("gateMsg").textContent = "Could not subscribe. Check your email and try again."; });
  });
  $("gateLater").addEventListener("click", function () { gateEl.hidden = true; gateMode = ""; });
  ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"].forEach(function (n) { listen(root, n, function () { lastInput = performance.now(); }, { passive: true }); });

  fill(-1); paint();

  /* ---------- Render loop ---------- */
  var last = performance.now(), bobPh = 0, prevX = state.x, prevZ = state.z;
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    var t = now / 1000;

    if (started && !subscribed && !frozen && !document.hidden && !videoOpen) {
      active += dt;
      if (!warned && active >= WARN_AT) { warned = true; spawnOfficers(2); notice("Officer: time check. You have been wandering a while. The walk closes in " + (END_AT - WARN_AT) + " seconds unless you subscribe.", 9000); setTimeout(clearOfficers, 9000); }
      if (active >= END_AT) { frozen = true; cancelAuto(); velF = 0; velY = 0; clearOfficers(); spawnOfficers(3); openGate("timeup"); }
    }
    var nearG = lockGates.length ? nearLockGate() : null;
    if (nearG && !frozen && gateEl.hidden && now - lastPrompt > 15000) openGate("room", nearG.room);
    if (!frozen && !dragging && !moving) {
      if (velF) { if (!moveForward(velF * dt)) velF = 0; velF *= Math.exp(-4 * dt); if (Math.abs(velF) < 0.02) velF = 0; }
      if (velY) { state.yaw += velY * dt; velY *= Math.exp(-5 * dt); if (Math.abs(velY) < 0.01) velY = 0; }
    }
    if (!moving && !frozen) {
      if (keys.arrowup || keys.w) moveForward(2.2 * dt);
      if (keys.arrowdown || keys.s) moveForward(-1.8 * dt);
      if (keys.arrowleft || keys.a) state.yaw += 1.3 * dt;
      if (keys.arrowright || keys.d) state.yaw -= 1.3 * dt;
    }
    checkZone();
    videoTick();

    if (!reduce) {
      var a = pgeo.attributes.position.array;
      for (var i = 0; i < N; i++) { a[i * 3 + 1] += pspd[i] * dt; if (a[i * 3 + 1] > 3.5) a[i * 3 + 1] = 0; }
      pgeo.attributes.position.needsUpdate = true;
      var s = sgeo.attributes.position.array;
      for (var k = 0; k < PN; k++) { var zz = s[k * 3 + 2] + sv[k] * dt; if (zz > 1) zz = -71; else if (zz < -71) zz = 1; s[k * 3 + 2] = zz; }
      sgeo.attributes.position.needsUpdate = true;
    }
    for (var j = 0; j < ticking.length; j++) {
      if (Math.abs(ticking[j].z - state.z) < 24) ticking[j].obj.tick(reduce ? 0 : t);
    }

    for (var sg = 0; sg < signs.length; sg++) { if (Math.abs(signs[sg].z - state.z) < 24) signs[sg].tick(reduce ? 0 : t); }

    var speed = Math.hypot(state.x - prevX, state.z - prevZ) / Math.max(dt, 0.001); prevX = state.x; prevZ = state.z;
    bobPh += speed * dt * 2.6;
    var bob = reduce ? 0 : Math.sin(bobPh * 2.2) * Math.min(1, speed / 1.4) * 0.03 + Math.sin(t * 0.9) * 0.01;
    camera.position.set(state.x, 1.6 + bob, state.z);
    camera.rotation.set(0, state.yaw, 0);
    camLight.position.copy(camera.position);
    renderer.render(scene, camera);
    if (alive) requestAnimationFrame(loop);
  }
  if (alive) requestAnimationFrame(loop);

  return function dispose() {
    alive = false;
    cleanups.forEach(function (f) { try { f(); } catch (e) {} });
    try {
      scene.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        ms.forEach(function (m) { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); });
      });
      texList.forEach(function (t) { t.dispose(); });
      vscreens.forEach(function (v) { if (v.video) { try { v.video.pause(); v.video.removeAttribute("src"); v.video.load(); } catch (e) {} } });
      closeVideo();
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    } catch (e) {}
  };
}
