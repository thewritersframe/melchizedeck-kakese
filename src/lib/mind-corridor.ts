/** Geometry for the corridor drawing in the "Walk through my mind" teaser (a 400 x 320 picture, vanishing point at 200,150). */
export type CorridorDoor = { side: "left" | "right"; pts: string; label?: string; lx: number; ly: number; fs: number; knob?: [number, number]; delay: number };

const VP = { x: 200, y: 150 };
const wallX = (side: "left" | "right", f: number) => (side === "left" ? VP.x - 200 * f : VP.x + 200 * f);
const floorY = (f: number) => VP.y + 170 * f;
const topY = (f: number) => VP.y - 28 * f; // top of a door, 62% of the wall height

function door(side: "left" | "right", f1: number, f2: number, label: string | undefined, delay: number): CorridorDoor {
  const x1 = wallX(side, f1), x2 = wallX(side, f2);
  const pts = [[x1, topY(f1)], [x2, topY(f2)], [x2, floorY(f2)], [x1, floorY(f1)]].map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
  const fm = (f1 + f2) / 2;
  return { side, pts, label, lx: (x1 + x2) / 2, ly: topY(fm) - 7, fs: 4 + 8 * fm, knob: [x2 + (side === "left" ? -(x2 - x1) * 0.18 : -(x2 - x1) * 0.18), (topY(fm) + floorY(fm)) / 2 + 6 * fm], delay };
}

/** Three doors a side, nearest first. Left doors are warm, right doors are cool, as in the real walk. */
export function corridorDoors(left: string[], right: string[]): CorridorDoor[] {
  const bands: [number, number][] = [[0.9, 0.62], [0.5, 0.35], [0.27, 0.2]];
  const out: CorridorDoor[] = [];
  bands.forEach(([a, b], i) => {
    out.push(door("left", a, b, i < 2 ? left[i] : undefined, i * 0.8));
    out.push(door("right", a, b, i < 2 ? right[i] : undefined, i * 0.8 + 0.4));
  });
  return out;
}

export const FLOOR_LINES_X = [-200, -90, 0, 80, 160, 240, 320, 400, 490, 600];
export const FLOOR_DEPTHS = [0.82, 0.58, 0.42, 0.31, 0.23].map((f) => VP.y + 170 * f);
export const BEAM_DEPTHS = [0.82, 0.58, 0.42, 0.31, 0.23].map((f) => VP.y - 150 * f);
export const DUST: [number, number, number][] = [[60, 90, 0], [120, 200, 1.2], [180, 120, 2.1], [250, 170, 0.6], [310, 100, 1.7], [350, 220, 2.6], [90, 260, 3.1], [220, 80, 0.9], [280, 250, 1.4], [150, 160, 2.8]];
