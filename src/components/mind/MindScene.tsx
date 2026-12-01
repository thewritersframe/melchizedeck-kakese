import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";

export type MindInput = { forward: number; turn: number; lookDrag: number };
export type MindSceneProps = {
  rooms: { key: string; side: "left" | "right" }[];
  visited: Set<string>;
  paused: boolean;
  input: MutableRefObject<MindInput>;
  resetToken: number;
  onNear: (index: number | null) => void;
  onOpen: (index: number) => void;
  onReady: () => void;
};

export const ROOM_SPACING = 7;
const SPEED = 3.2;
const TURN = 1.8;
const REACH = 3.2;

/** Resolve a CSS colour token (any syntax, incl. oklch) to a THREE.Color via a 1px canvas. */
function tokenColor(name: string, fallback: string) {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const ctx = c.getContext("2d");
    if (!ctx) return new THREE.Color(fallback);
    ctx.fillStyle = fallback;
    ctx.fillStyle = raw;
    ctx.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
    return new THREE.Color(r / 255, g / 255, b / 255);
  } catch {
    return new THREE.Color(fallback);
  }
}

export function roomPosition(i: number, side: "left" | "right"): [number, number, number] {
  return [side === "left" ? -4.2 : 4.2, 1.4, -(Math.floor(i / 2) + 1) * ROOM_SPACING + (side === "right" ? -2 : 0)];
}

function Rig({ rooms, input, paused, resetToken, onNear }: Pick<MindSceneProps, "rooms" | "input" | "paused" | "resetToken" | "onNear">) {
  const { camera } = useThree();
  const state = useRef({ x: 0, z: 3, yaw: 0, near: -2 as number | null });
  useEffect(() => {
    state.current = { x: 0, z: 3, yaw: 0, near: -2 };
  }, [resetToken]);
  const zMin = -(Math.ceil(rooms.length / 2) + 1) * ROOM_SPACING;
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = state.current;
    const inp = input.current;
    if (!paused) {
      s.yaw += (-inp.turn * TURN * dt) + inp.lookDrag;
      s.yaw = THREE.MathUtils.clamp(s.yaw, -1.3, 1.3);
      s.x += -Math.sin(s.yaw) * inp.forward * SPEED * dt;
      s.z += -Math.cos(s.yaw) * inp.forward * SPEED * dt;
      s.x = THREE.MathUtils.clamp(s.x, -2.4, 2.4);
      s.z = THREE.MathUtils.clamp(s.z, zMin, 4);
    }
    inp.lookDrag = 0;
    camera.position.set(s.x, 1.6, s.z);
    camera.rotation.set(0, s.yaw, 0);
    let best: number | null = null;
    let bestD = REACH;
    rooms.forEach((r, i) => {
      const [rx, , rz] = roomPosition(i, r.side);
      const d = Math.hypot(rx * 0.55 - s.x, rz - s.z);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best !== s.near) { s.near = best; onNear(best); }
  });
  return null;
}

function Room({ i, side, visited, paused, gold, cream, onOpen }: { i: number; side: "left" | "right"; visited: boolean; paused: boolean; gold: THREE.Color; cream: THREE.Color; onOpen: (i: number) => void }) {
  const pos = roomPosition(i, side);
  const shell = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (paused) return;
    const t = clock.elapsedTime + i;
    if (shell.current) { shell.current.rotation.y = t * 0.25; shell.current.rotation.x = t * 0.15; }
    if (core.current) core.current.scale.setScalar(1 + Math.sin(t * 1.6) * 0.08);
  });
  return (
    <group position={pos}>
      <mesh ref={shell} onClick={(e) => { e.stopPropagation(); onOpen(i); }}
        onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <icosahedronGeometry args={[1.25, 1]} />
        <meshBasicMaterial color={gold} wireframe transparent opacity={visited ? 0.45 : 0.9} />
      </mesh>
      <mesh ref={core} onClick={(e) => { e.stopPropagation(); onOpen(i); }}>
        <sphereGeometry args={[0.55, 16, 12]} />
        <meshBasicMaterial color={visited ? cream : gold} transparent opacity={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.39, 0]}>
        <ringGeometry args={[1.5, 1.8, 40]} />
        <meshBasicMaterial color={gold} transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Synapses({ rooms, paused, gold }: { rooms: MindSceneProps["rooms"]; paused: boolean; gold: THREE.Color }) {
  const mat = useRef<THREE.LineBasicMaterial>(null);
  const geom = useMemo(() => {
    const pts: number[] = [];
    rooms.forEach((r, i) => {
      if (i === 0) return;
      const a = roomPosition(i - 1, rooms[i - 1]!.side);
      const b = roomPosition(i, r.side);
      const mid = [(a[0] + b[0]) / 2, 3.6, (a[2] + b[2]) / 2];
      pts.push(...a, ...mid, ...mid, ...b);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [rooms]);
  useFrame(({ clock }) => {
    if (!paused && mat.current) mat.current.opacity = 0.25 + (Math.sin(clock.elapsedTime * 2.2) + 1) * 0.3;
  });
  return (
    <lineSegments geometry={geom}>
      <lineBasicMaterial ref={mat} color={gold} transparent opacity={0.5} />
    </lineSegments>
  );
}

function Particles({ paused, cream, length, count }: { paused: boolean; cream: THREE.Color; length: number; count: number }) {
  const ref = useRef<THREE.Points>(null);
  const geom = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 14;
      arr[i * 3 + 1] = Math.random() * 6;
      arr[i * 3 + 2] = 4 - Math.random() * (length + 8);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    return g;
  }, [count, length]);
  useFrame((_, delta) => {
    if (paused || !ref.current) return;
    const a = ref.current.geometry.attributes["position"] as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      let y = a.getY(i) + Math.min(delta, 0.05) * 0.25;
      if (y > 6) y = 0;
      a.setY(i, y);
    }
    a.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geom}>
      <pointsMaterial color={cream} size={0.06} transparent opacity={0.7} sizeAttenuation />
    </points>
  );
}

function Corridor({ length, gold }: { length: number; gold: THREE.Color }) {
  const rings = Math.ceil(length / 4) + 2;
  return (
    <group>
      <gridHelper args={[8, 8, gold, gold]} position={[0, 0, -length / 2 + 4]} scale={[1, 1, (length + 10) / 8]} />
      {Array.from({ length: rings }, (_, i) => (
        <mesh key={i} position={[0, 1.6, 4 - i * 4]}>
          <torusGeometry args={[3, 0.015, 6, 48, Math.PI]} />
          <meshBasicMaterial color={gold} transparent opacity={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function ReadySignal({ onReady }: { onReady: () => void }) {
  const done = useRef(false);
  useFrame(() => { if (!done.current) { done.current = true; onReady(); } });
  return null;
}

export default function MindScene(props: MindSceneProps) {
  const colors = useMemo(() => ({
    gold: tokenColor("--gold", "#e0b04a"),
    cream: tokenColor("--cream", "#f5efe4"),
    bg: tokenColor("--background", "#0b0f1a"),
  }), []);
  const length = (Math.ceil(props.rooms.length / 2) + 1) * ROOM_SPACING;
  const lowEnd = typeof navigator !== "undefined" && ((navigator.hardwareConcurrency ?? 8) <= 4 || window.innerWidth < 700);
  return (
    <Canvas
      dpr={lowEnd ? [1, 1.25] : [1, 1.75]}
      gl={{ antialias: !lowEnd, powerPreference: "low-power" }}
      camera={{ fov: 70, near: 0.1, far: 80, position: [0, 1.6, 3] }}
      frameloop={props.paused ? "demand" : "always"}
    >
      <color attach="background" args={[colors.bg]} />
      <fog attach="fog" args={[colors.bg, 6, 30]} />
      <Rig rooms={props.rooms} input={props.input} paused={props.paused} resetToken={props.resetToken} onNear={props.onNear} />
      <Corridor length={length} gold={colors.gold} />
      <Synapses rooms={props.rooms} paused={props.paused} gold={colors.gold} />
      <Particles paused={props.paused} cream={colors.cream} length={length} count={lowEnd ? 250 : 600} />
      {props.rooms.map((r, i) => (
        <Room key={r.key} i={i} side={r.side} visited={props.visited.has(r.key)} paused={props.paused} gold={colors.gold} cream={colors.cream} onOpen={props.onOpen} />
      ))}
      <ReadySignal onReady={props.onReady} />
    </Canvas>
  );
}
