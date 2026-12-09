import { contrastRatio, hexToRgb, PALETTE_PAIRS } from "@/lib/contrast";

/** A free colour suggester that runs in the browser: no AI service, no keys. */
export type LocalPalette = { colors: Record<string, string>; rationale: string };

type HSL = [number, number, number]; // h 0-360, s 0-1, l 0-1

function rgbToHsl(r: number, g: number, b: number): HSL {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360; s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l));
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (v: number) => Math.round(v * 255).toString(16).padStart(2, "0");
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

function hexToHsl(hex: string): HSL {
  const rgb = hexToRgb(hex) ?? [0, 0, 0];
  return rgbToHsl(rgb[0], rgb[1], rgb[2]);
}

const WORD_HUES: [RegExp, number][] = [
  [/\b(gold|golden|amber|honey|hope|hopeful)\b/, 42], [/\b(orange|sunset|sunrise|terracotta)\b/, 24], [/\b(red|passion|crimson)\b/, 4],
  [/\b(pink|rose|magenta)\b/, 330], [/\b(purple|royal|violet)\b/, 272], [/\b(blue|ocean|sea|sky|calm|trust)\b/, 214],
  [/\b(teal|turquoise|aqua)\b/, 178], [/\b(green|nature|forest|fresh|savanna)\b/, 140],
  [/\b(earthy|earth|african|africa|brown|warm|literary)\b/, 30],
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that image."));
    img.src = url;
  });
}

async function readImage(url: string) {
  const img = await loadImage(url);
  const size = 72, c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Could not read that image.");
  ctx.drawImage(img, 0, 0, size, size);
  const px = ctx.getImageData(0, 0, size, size).data;
  const buckets = Array.from({ length: 36 }, () => ({ w: 0, sin: 0, cos: 0, s: 0, n: 0 }));
  let lightSum = 0, count = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const [h, s, l] = rgbToHsl(px[i], px[i + 1], px[i + 2]);
    lightSum += l; count++;
    if (s < 0.2 || l < 0.12 || l > 0.92) continue;
    const w = s * (1 - Math.abs(l - 0.5));
    const b = buckets[Math.floor(h / 10) % 36];
    b.w += w; b.sin += Math.sin((h * Math.PI) / 180) * w; b.cos += Math.cos((h * Math.PI) / 180) * w; b.s += s; b.n++;
  }
  const best = buckets.reduce((a, b) => (b.w > a.w ? b : a), buckets[0]);
  const avgLight = count ? lightSum / count : 0.4;
  if (best.w <= 0) return { hue: null as number | null, sat: 0.6, avgLight };
  const hue = ((Math.atan2(best.sin, best.cos) * 180) / Math.PI + 360) % 360;
  return { hue, sat: Math.min(0.88, Math.max(0.5, best.s / best.n)), avgLight };
}

/** Move a text colour lighter or darker until it is readable on its background. */
function ensure(fg: string, bg: string, min: number): string {
  if ((contrastRatio(fg, bg) ?? 0) >= min) return fg;
  const [h, s, l] = hexToHsl(fg);
  const bgLight = hexToHsl(bg)[2], dir = bgLight < 0.5 ? 1 : -1;
  let cur = l;
  for (let i = 0; i < 60; i++) {
    cur = Math.min(1, Math.max(0, cur + dir * 0.015));
    const candidate = hslToHex(h, s, cur);
    if ((contrastRatio(candidate, bg) ?? 0) >= min) return candidate;
  }
  return dir > 0 ? "#ffffff" : "#000000";
}

export async function suggestLocalPalette(goals: string, imageUrl?: string): Promise<LocalPalette> {
  const text = goals.toLowerCase();
  let accentHue: number | null = null, accentSat = 0.7, avgLight: number | null = null;
  const notes: string[] = [];

  if (imageUrl) {
    const r = await readImage(imageUrl);
    accentHue = r.hue; accentSat = r.sat; avgLight = r.avgLight;
    notes.push(r.hue === null ? "The photo is almost grey, so I used a warm gold accent." : "The accent comes from the strongest colour in your photo.");
  }
  if (accentHue === null) {
    const hit = WORD_HUES.find(([re]) => re.test(text));
    accentHue = hit ? hit[1] : 40;
    if (!imageUrl) notes.push(hit ? "The accent follows the colour words you typed." : "No colour words were found, so I used a warm gold accent.");
  } else {
    const hit = WORD_HUES.find(([re]) => /\b(gold|golden|orange|red|pink|purple|blue|teal|green)\b/.test(text) && re.test(text));
    if (hit) { accentHue = hit[1]; notes.push("You named a colour, so the accent follows it."); }
  }

  const wantsLight = /\b(light|bright|white|clean|airy|paper|daylight)\b/.test(text);
  const wantsDark = /\b(dark|night|black|deep|moody|cinematic)\b/.test(text);
  const light = wantsLight ? true : wantsDark ? false : avgLight !== null ? avgLight > 0.66 : false;
  const warm = /\b(warm|earthy|earth|african|africa|literary|sunset)\b/.test(text);
  const cool = /\b(cool|calm|ocean|sea|sky|blue)\b/.test(text);
  const neutralHue = warm ? 30 : cool ? 214 : accentHue;
  const nh = neutralHue;

  const c: Record<string, string> = light
    ? {
        background: hslToHex(nh, 0.3, 0.96), card: hslToHex(nh, 0.25, 0.99), muted: hslToHex(nh, 0.2, 0.92), border: hslToHex(nh, 0.18, 0.82),
        foreground: hslToHex(nh, 0.3, 0.13), cream: hslToHex(nh, 0.35, 0.1), mutedForeground: hslToHex(nh, 0.12, 0.36),
        gold: hslToHex(accentHue, accentSat, 0.36), primary: hslToHex(accentHue, accentSat, 0.34), primaryForeground: "#ffffff",
        destructive: hslToHex(0, 0.7, 0.42),
      }
    : {
        background: hslToHex(nh, 0.3, 0.07), card: hslToHex(nh, 0.24, 0.11), muted: hslToHex(nh, 0.2, 0.16), border: hslToHex(nh, 0.2, 0.22),
        foreground: hslToHex(nh, 0.14, 0.92), cream: hslToHex(nh, 0.3, 0.96), mutedForeground: hslToHex(nh, 0.12, 0.68),
        gold: hslToHex(accentHue, Math.max(accentSat, 0.65), 0.6), primary: hslToHex(accentHue, Math.max(accentSat, 0.65), 0.58), primaryForeground: hslToHex(nh, 0.3, 0.07),
        destructive: hslToHex(0, 0.72, 0.6),
      };

  // Make every text pair easy to read.
  for (const p of PALETTE_PAIRS) {
    if (p.fg === "primaryForeground") {
      const dark = hslToHex(nh, 0.3, 0.07), white = "#ffffff";
      c.primaryForeground = (contrastRatio(dark, c.primary) ?? 0) >= (contrastRatio(white, c.primary) ?? 0) ? dark : white;
    } else {
      c[p.fg] = ensure(c[p.fg], c[p.bg], p.min);
    }
  }
  c.foreground = ensure(c.foreground, c.card, 4.5);
  c.gold = ensure(c.gold, c.card, 3);

  return {
    colors: c,
    rationale: `${light ? "A light" : "A dark"} base. ${notes.join(" ")} Text colours were adjusted so they stay easy to read. Review the swatches, then press Use these colours.`,
  };
}
