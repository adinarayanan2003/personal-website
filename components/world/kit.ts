import * as THREE from "three";

/** Everything a place needs to build itself into the shared world. */
export type PlaceKit = {
  scene: THREE.Scene;
  /** Scene palette of the active theme: [_, GRID, T1, T2, T3, T4, W1, W2, W3, N1, N2, N3, INK]. */
  pal: readonly string[];
  /**
   * A colour; `hot` scales it past 1 so the bloom picks it up and it glows. On a light
   * theme there is (almost) no glow: hot colours stay their own strong ink colour.
   */
  col: (hex: string) => THREE.Color;
  hot: (hex: string, k: number) => THREE.Color;
  cube: THREE.BoxGeometry;
  narrow: boolean;
  /** A light theme (paper): pictures at full strength, glow scaled right down. */
  light: boolean;
  /** Multiplies every solid's self-glow; light themes turn it nearly off so surfaces don't wash out. */
  glowScale: number;
};

/** A label pinned to a point in the world, shown while `show` is above 0. */
export type Tag = { text: string; at: () => THREE.Vector3; show: (phase: number) => number };

/**
 * One project built as a place in the world. `views` are camera positions and the points
 * they look at: the first is the arrival shot, then one per step of the story.
 */
export type Place = {
  slug: string;
  anchor: THREE.Vector3;
  views: { cam: THREE.Vector3; look: THREE.Vector3 }[];
  /**
   * Advance the place. `phase` counts steps: 0 is the first step's shot, 1 the second
   * and so on, negative while the camera is still arriving. `t` is seconds of ambient time.
   */
  update: (phase: number, t: number, dt: number) => void;
  tags?: Tag[];
};

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 0 → 1 → 0 across [a, b], with short fades. */
export const span = (v: number, a: number, b: number, fade = 0.25) => smooth(a - fade, a, v) * (1 - smooth(b, b + fade, v));

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A small seeded random, so places look the same on every visit. */
export function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
/** Stretch a unit cylinder (or box) between two points. */
export function between(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  tmp.copy(b).sub(a);
  const len = tmp.length();
  m.visible = len > 0.05;
  if (!m.visible) return;
  m.position.copy(a).addScaledVector(tmp, 0.5);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(UP, tmp.normalize());
}

/** A lit cube with a little glow of its own; `glow` raises it toward full bloom. */
export function solid(kit: PlaceKit, hex: string, size: number | [number, number, number], glow = 0.28) {
  const c = kit.col(hex);
  const m = new THREE.Mesh(
    kit.cube,
    new THREE.MeshStandardMaterial({ color: c, emissive: c.clone(), emissiveIntensity: glow * kit.glowScale, roughness: 0.55, metalness: 0.15 }),
  );
  if (Array.isArray(size)) m.scale.set(...size);
  else m.scale.setScalar(size);
  kit.scene.add(m);
  return m;
}

/** An unlit cube in a glowing colour. */
export function lamp(kit: PlaceKit, hex: string, size: number | [number, number, number], k = 2) {
  const m = new THREE.Mesh(kit.cube, new THREE.MeshBasicMaterial({ color: kit.hot(hex, k), transparent: true }));
  if (Array.isArray(size)) m.scale.set(...size);
  else m.scale.setScalar(size);
  kit.scene.add(m);
  return m;
}

/** Set how strongly a solid() glows, and optionally recolour it. */
export function setGlow(m: THREE.Mesh, glow: number, hex?: string, kit?: PlaceKit) {
  const mat = m.material as THREE.MeshStandardMaterial;
  if (hex && kit) {
    const c = kit.col(hex);
    mat.color.copy(c);
    mat.emissive.copy(c);
  }
  mat.emissiveIntensity = glow * (kit?.glowScale ?? 1);
}

/** A thin glowing rod, for beams and trails; place it with between(). */
export function rod(kit: PlaceKit, hex: string, radius = 0.08, k = 1.8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 6), new THREE.MeshBasicMaterial({ color: kit.hot(hex, k), transparent: true }));
  m.visible = false;
  kit.scene.add(m);
  return m;
}

/** A flat ring lying on the ground plane, for pulses. */
export function ring(kit: PlaceKit, hex: string, inner = 1.6, outer = 1.85) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 48),
    new THREE.MeshBasicMaterial({ color: kit.hot(hex, 2), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  kit.scene.add(m);
  return m;
}

/** Fade a basic-material mesh in and out. */
export function fade(m: THREE.Mesh, o: number) {
  const mat = m.material as THREE.MeshBasicMaterial;
  mat.opacity = o;
  m.visible = o > 0.005;
}

/**
 * A small pixel-art picture for a screen or a frame: drawn on a canvas at a few dozen
 * pixels and shown with nearest-neighbour scaling, so it stays crisp and blocky.
 */
export function pixelTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
