import * as THREE from "three";

import { bands, isOn } from "@/lib/dj";

import { V, lamp, setGlow, smooth, solid, type Place, type PlaceKit } from "../kit";
import { put, voxels, type Cell } from "../voxels";
import { shot } from "./shot";

/** Outside work: a trading floor, a running track and a DJ booth that plays along with the site's own set. */
export function about(kit: PlaceKit, A: THREE.Vector3): Place {
  const { pal } = kit;
  const spots = [V(A.x - 26, 0, A.z + 4), V(A.x, 0, A.z - 14), V(A.x + 27, 0, A.z + 4)];
  const bases = spots.map((s) => {
    const m = solid(kit, pal[3], [22, 1.6, 17], 0.12);
    m.position.set(s.x, 1.1, s.z);
    return m;
  });
  const FLOOR = 1.9;

  // Trading: candles, always one more on the right.
  const N = 11;
  const price = (i: number) => 6 + Math.sin(i * 0.55) * 2.6 + Math.sin(i * 1.7) * 1.4;
  const candles = Array.from({ length: N }, () => ({ up: solid(kit, pal[4], 1, 0.5), down: solid(kit, pal[7], 1, 0.5), wick: solid(kit, pal[11], 1, 0.3) }));

  // Running: laps around a track, with a barbell waiting in the middle.
  const R = spots[1];
  const track: Cell[] = [];
  for (let x = -10; x <= 10; x++)
    for (let z = -7; z <= 7; z++) {
      const r = Math.hypot(x / 10, z / 7);
      if (r < 1.04 && r > 0.66) track.push({ x, y: 0, z, hex: r > 0.84 ? pal[7] : pal[6] });
    }
  voxels(kit, track, 1).position.set(R.x, FLOOR + 0.3, R.z);
  const runner = new THREE.Group();
  kit.scene.add(runner);
  const part = (hex: string, s: [number, number, number], y: number, pivot?: [number, number]) => {
    const m = solid(kit, hex, s, 0.25);
    const g = new THREE.Group();
    g.add(m);
    if (pivot) {
      m.position.y = -s[1] / 2;
      g.position.set(pivot[0], pivot[1], 0);
    } else m.position.y = y;
    runner.add(g);
    return g;
  };
  part(pal[12], [1.7, 1.7, 1.7], 7);
  part(pal[8], [2, 2.8, 1.2], 4.6);
  const arms = [part(pal[12], [0.6, 2.4, 0.7], 0, [-1.35, 5.8]), part(pal[12], [0.6, 2.4, 0.7], 0, [1.35, 5.8])];
  const legs = [part(pal[4], [0.8, 3.2, 0.9], 0, [-0.55, 3.3]), part(pal[4], [0.8, 3.2, 0.9], 0, [0.55, 3.3])];
  const put3 = (hex: string, s: [number, number, number], x: number, y: number, z: number) => solid(kit, hex, s, 0.3).position.set(R.x + x, FLOOR + y, R.z + z);
  put3(pal[11], [9, 0.35, 0.35], 0, 3.6, 0);
  [-1, 1].forEach((k) => {
    put3(pal[10], [0.5, 3.6, 0.5], k * 2.2, 1.8, -0.2);
    put3(pal[4], [0.7, 3.2, 3.2], k * 3.6, 3.6, 0);
    put3(pal[5], [0.5, 2.2, 2.2], k * 4.3, 3.6, 0);
  });

  // DJing: two decks, a mixer, and a wall of levels behind them.
  const D = spots[2];
  const desk = solid(kit, pal[10], [16, 3, 6], 0.2);
  desk.position.set(D.x, FLOOR + 1.5, D.z + 2);
  const decks = [-5, 5].map((x) => {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.4, 24), new THREE.MeshStandardMaterial({ color: kit.col(pal[9]), roughness: 0.4 }));
    const label = lamp(kit, pal[8], [1.4, 0.2, 1.4], 1.6);
    const mark = lamp(kit, pal[12], [0.3, 0.2, 2], 1);
    label.position.y = 0.25;
    mark.position.set(0, 0.25, 1.5);
    g.add(plate, label, mark);
    g.position.set(D.x + x, FLOOR + 3.25, D.z + 2);
    kit.scene.add(g);
    return g;
  });
  const knobs = [-1, 0, 1].map((k) => {
    const m = lamp(kit, pal[5], [0.5, 0.5, 1], 1.5);
    m.position.set(D.x + k * 1.1, FLOOR + 3.2, D.z + 2);
    return m;
  });
  const COLS = 14;
  const ROWS = 9;
  const wall: Cell[] = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) wall.push({ x: c, y: r, z: 0, hex: r > 6 ? pal[8] : r > 4 ? pal[5] : pal[4] });
  const meter = voxels(kit, wall, 1, 1.15);
  meter.position.set(D.x - (COLS - 1) * 0.65, FLOOR + 1.5, D.z - 5);
  const level = new Array<number>(COLS).fill(0);

  const mid = (i: number) => V(spots[i].x, 6.5, spots[i].z);
  return {
    slug: "about",
    anchor: A,
    views: [
      shot(kit, V(A.x, 7, A.z), [-10, 40, 104], 16),
      shot(kit, V(A.x, 7, A.z), [10, 30, 94], 16),
      shot(kit, mid(0), [14, 10, 36], 11),
      shot(kit, mid(1), [-8, 11, 36], 11),
      shot(kit, mid(2), [-12, 11, 35], 11),
    ],
    tags: ["Attention trading", "Gym and running", "DJing"].map((text, i) => ({
      text,
      at: () => V(spots[i].x, 15, spots[i].z),
      show: (p: number) => (p < 0.4 && i < 2 ? 1 : 1 - smooth(0.4, 0.7, Math.abs(p - i - 1))),
    })),
    update(phase, t, dt) {
      const on = Math.round(phase) - 1;
      bases.forEach((b, i) => setGlow(b, on === i ? 0.6 : 0.12, undefined, kit));

      const scroll = t * 0.7;
      const first = Math.floor(scroll);
      candles.forEach(({ up, down, wick }, k) => {
        const i = first + k;
        const [a, b] = [price(i), price(i + 1)];
        const x = spots[0].x - 9 + (k - (scroll - first)) * 1.8;
        const grow = k === N - 1 ? scroll - first : k === 0 ? 1 - (scroll - first) : 1;
        const m = b > a ? up : down;
        up.visible = b > a;
        down.visible = !up.visible;
        m.scale.set(1.2 * grow, Math.max(0.5, Math.abs(b - a)), 1.2 * grow);
        m.position.set(x, FLOOR + (a + b) / 2 - 0.5, spots[0].z);
        wick.scale.set(0.25 * grow, Math.abs(b - a) + 2, 0.25 * grow);
        wick.position.copy(m.position);
      });

      const a = -t * 0.85;
      runner.position.set(R.x + Math.cos(a) * 8.4, FLOOR + 0.8 + Math.abs(Math.sin(t * 7)) * 0.45, R.z + Math.sin(a) * 5.9);
      runner.rotation.y = Math.atan2(Math.sin(a) * 8.4, -Math.cos(a) * 5.9);
      const swing = Math.sin(t * 7) * 0.9;
      legs[0].rotation.x = arms[1].rotation.x = swing;
      legs[1].rotation.x = arms[0].rotation.x = -swing;

      decks.forEach((g, i) => (g.rotation.y = -t * (i ? 2.2 : 2.6)));
      knobs.forEach((k, i) => (k.position.z = D.z + 2 + Math.sin(t * 0.9 + i * 2) * 1.2));
      const live = isOn() ? bands(COLS) : null;
      wall.forEach((c, i) => {
        if (c.y === 0) {
          const to = live ? live[c.x] * 1.15 : 0.32 + 0.22 * Math.sin(t * 2.4 + c.x * 0.8) + 0.14 * Math.sin(t * 5 + c.x * 2.1);
          level[c.x] += (to - level[c.x]) * (1 - Math.exp(-dt * 12));
        }
        put(meter, i, c.x * 1.3, c.y * 1.3, 0, c.y / ROWS < level[c.x] ? 1.1 : 0.22);
      });
      meter.instanceMatrix.needsUpdate = true;
    },
  };
}
