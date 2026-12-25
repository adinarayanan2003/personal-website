import * as THREE from "three";

import { V, lamp, seeded, setGlow, smooth, type Place, type PlaceKit } from "../kit";
import { beetle, box, inGroup, light } from "../objects";
import { put, voxels, type Cell } from "../voxels";
import { shot } from "./shot";

/**
 * Oracle, three tools on one floor: a bug that finds its own drawer (SubcompIQ), a log
 * printout run through a scanner (DIAG AI) and a computer typing its own patch (GenParse).
 */
export function oracle(kit: PlaceKit, A: THREE.Vector3): Place {
  const { pal } = kit;
  const rnd = seeded(7);
  const X = [-32, 0, 32].map((x) => A.x + x);
  const Z = A.z;
  const pads = X.map((x, i) => box(kit, pal[i === 1 ? 10 : 3], [27, 1, 24], x, 0.9, Z, 0.12));
  const TOP = 1.4;

  // SubcompIQ. A cabinet of sub-components, and past bugs on the floor that point the way.
  const cab = inGroup(kit, X[0], TOP, Z - 8);
  const COLS = 5;
  const ROWS = 4;
  box(cab.k, pal[10], [21, 14.6, 4], 0, 7.3, -0.4, 0.15);
  const drawers = Array.from({ length: COLS * ROWS }, (_, i) => {
    const d = inGroup(cab.k, -8 + (i % COLS) * 4, 2 + Math.floor(i / COLS) * 3.5, 1.7);
    const face = box(d.k, pal[3], [3.7, 3.1, 0.6], 0, 0, 0, 0.25);
    box(d.k, pal[2], [3.2, 2.4, 3], 0, -0.1, -1.6, 0.2);
    box(d.k, pal[12], [1.3, 0.35, 0.4], 0, 0.1, 0.45, 0.2);
    return { g: d.g, face };
  });
  const HOME = 3; // bottom row, so the bug can walk in
  const stones = [V(-9, 0, 7), V(-3.5, 0, 1.5), V(2.5, 0, 5.5), V(4, 0, 0)].map((o) => {
    const m = box(kit, pal[10], [2.6, 0.5, 2.6], X[0] + o.x, TOP + 0.25, Z + o.z, 0.2);
    return { m, at: V(X[0] + o.x, TOP + 0.4, Z + o.z) };
  });
  const goal = V(X[0] - 8 + HOME * 4, TOP + 1.2, Z - 4.6);
  const path = new THREE.CatmullRomCurve3([V(X[0] - 12, TOP + 0.2, Z + 11), ...stones.map((s) => s.at), V(goal.x, TOP + 0.3, Z - 2), goal], false, "centripetal");
  const dots = Array.from({ length: 30 }, (_, i) => {
    const m = lamp(kit, pal[5], 0.3, 1.5);
    m.position.copy(path.getPointAt(i / 30));
    return m;
  });
  const bug = beetle(kit);
  const ahead = V(0, 0, 0);

  // DIAG AI. Paper runs left to right; past the scanner, the red lines drop into the tray.
  const D = inGroup(kit, X[1], TOP, Z - 1);
  box(D.k, pal[11], [24, 0.4, 7], 0, 4.6, 0, 0.35);
  [-11, 11].forEach((x) => [-2.8, 2.8].forEach((z) => box(D.k, pal[10], [0.8, 4.4, 0.8], x, 2.2, z)));
  const roll = inGroup(D.k, -12, 5.6, 0);
  const wound: Cell[] = [];
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) if (Math.hypot(x, y) < 2.6) for (let z = -3; z <= 3; z++) wound.push({ x, y, z, hex: (x + y) % 2 ? pal[11] : pal[12] });
  voxels(roll.k, wound, 0.9);
  box(D.k, pal[3], [4.6, 8, 1.4], 0, 8, -4.6, 0.4);
  box(D.k, pal[3], [4.6, 8, 1.4], 0, 8, 4.6, 0.4);
  box(D.k, pal[4], [5.4, 3.4, 11], 0, 13, 0, 0.4);
  const beam = light(D.k, pal[5], [0.3, 6, 7.6], 0, 8, 0, 1.4);
  (beam.material as THREE.MeshBasicMaterial).depthWrite = false;
  const status = [-1.4, 0, 1.4].map((x) => light(D.k, pal[8], [0.7, 0.7, 0.3], x, 13, 5.7, 1.6));
  const LINES = 26;
  const lines = Array.from({ length: LINES }, (_, i) => ({ u: i / LINES, len: 2 + rnd() * 3.4, err: i % 5 === 2, z: (rnd() - 0.5) * 1.6 }));
  const ink = voxels(D.k, lines.map((l) => ({ x: 0, y: 0, z: 0, hex: l.err ? pal[8] : pal[9] })), 1);
  (ink.material as THREE.MeshStandardMaterial).emissive.copy(kit.col(pal[8])).multiplyScalar(0.12);
  const tray = inGroup(D.k, 6.5, 0, 8.4);
  box(tray.k, pal[7], [9, 0.5, 5], 0, 0.3, 0);
  [-4.4, 4.4].forEach((x) => box(tray.k, pal[7], [0.5, 2.2, 5], x, 1.2, 0));
  [-2.4, 2.4].forEach((z) => box(tray.k, pal[7], [9, 2.2, 0.5], 0, 1.2, z));
  for (let i = 0; i < 9; i++) light(tray.k, pal[8], [1.4, 0.7, 1], -3 + (i % 3) * 3 + rnd(), 1 + Math.floor(i / 4) * 0.7, -1.2 + rnd() * 2.4, 1.3).rotation.y = rnd() * 3;

  // GenParse. A laptop big enough to stand on, typing by itself.
  const G = inGroup(kit, X[2], TOP, Z - 2);
  box(G.k, pal[11], [20, 1, 12], 0, 0.5, 3.4, 0.2);
  const lid = inGroup(G.k, 0, 1, -2.4);
  lid.g.rotation.x = -0.16;
  box(lid.k, pal[11], [20, 13, 0.8], 0, 6.5, 0, 0.2);
  box(lid.k, pal[9], [18.4, 11.4, 0.3], 0, 6.6, 0.45, 0.05);
  const code = [
    [0, 7, 4], [1.6, 9, 4], [1.6, 5, 11], [3.2, 8, 8], [3.2, 6, 8], [1.6, 4, 11], [0, 3, 4],
  ].map(([x, w, c], i) => ({ m: light(lid.k, pal[c], [w, 0.7, 0.3], 0, 11 - i * 1.4, 0.8, 1.2), x: -8 + x, w }));
  const caret = light(lid.k, pal[12], [0.5, 1, 0.3], 0, 0, 0.8, 1.4);
  const keys = Array.from({ length: 36 }, (_, i) => box(G.k, pal[i % 7 === 3 ? 4 : 10], [1.3, 0.6, 1.3], -8.2 + (i % 12) * 1.5, 1.3, 1.8 + Math.floor(i / 12) * 1.7, 0.2));

  const mid = (i: number) => V(X[i], 8, Z - 1);
  return {
    slug: "oracle",
    anchor: A,
    clear: [V(X[0], 0, Z), V(X[2], 0, Z)],
    rewind: 1,
    views: [shot(kit, V(A.x, 7, Z), [-18, 36, 92], 16), shot(kit, mid(0), [13, 13, 50], 8, 10), shot(kit, mid(1), [17, 13, 50], 8, 10), shot(kit, mid(2), [-14, 12, 48], 8, 10)],
    tags: [
      { text: "New bug", at: () => bug.g.position.clone().add(V(0, 4, 0)), show: (p) => (bug.g.visible ? 1 - smooth(0.4, 0.7, Math.abs(p)) : 0) },
      { text: "Sub-components", at: () => V(X[0], 18, Z - 8), show: (p) => 1 - smooth(0.4, 0.7, Math.abs(p)) },
      { text: "Logs", at: () => V(X[1] - 12, 11.5, Z), show: (p) => 1 - smooth(0.4, 0.7, Math.abs(p - 1)) },
      { text: "Errors", at: () => V(X[1] + 6.5, 5.5, Z + 8), show: (p) => 1 - smooth(0.4, 0.7, Math.abs(p - 1)) },
      { text: "A patch", at: () => V(X[2], 17.5, Z - 4), show: (p) => 1 - smooth(0.4, 0.7, Math.abs(p - 2)) },
    ],
    update(phase, t, dt) {
      const on = Math.round(phase);
      pads.forEach((b, i) => setGlow(b, on === i ? 0.4 : 0.12, undefined, kit));

      // The walk: pausing at each past bug, then into its drawer, which shuts behind it.
      const c = (t * 0.11) % 1;
      const u = smooth(0, 0.12, c) * 0.2 + smooth(0.15, 0.27, c) * 0.18 + smooth(0.3, 0.42, c) * 0.2 + smooth(0.45, 0.55, c) * 0.16 + smooth(0.58, 0.72, c) * 0.26;
      const moving = [0.15, 0.3, 0.45, 0.58].every((s) => c < s - 0.03 || c > s) && c < 0.72;
      path.getPointAt(Math.min(1, u), bug.g.position);
      path.getPointAt(Math.min(1, u + 0.02), ahead);
      if (u < 0.97) {
        const want = Math.atan2(ahead.x - bug.g.position.x, ahead.z - bug.g.position.z);
        const turn = Math.atan2(Math.sin(want - bug.g.rotation.y), Math.cos(want - bug.g.rotation.y));
        bug.g.rotation.y += turn * (1 - Math.exp(-dt * 8));
      }
      bug.scuttle(t, moving ? 1 : 0.12);
      bug.g.scale.setScalar(1 - smooth(0.68, 0.73, c) * 0.75);
      bug.g.visible = c < 0.735;
      const open = smooth(0.5, 0.58, c) * (1 - smooth(0.76, 0.82, c));
      drawers.forEach((d, i) => {
        d.g.position.z = 1.7 + (i === HOME ? open * 2.6 : 0);
        const found = i === HOME && c > 0.5;
        setGlow(d.face, found ? 1.1 : 0.25, found ? pal[5] : pal[3], kit);
      });
      stones.forEach(({ m, at }, i) => {
        const lit = bug.g.position.z < at.z + 1.2 || c > 0.3 + i * 0.1 ? c > 0.1 + i * 0.13 : false;
        setGlow(m, lit ? 1 : 0.2, lit ? pal[4] : pal[10], kit);
      });
      dots.forEach((m, i) => (m.visible = i / 30 < u && c < 0.85));

      roll.g.rotation.z = -t * 0.7;
      lines.forEach((l, i) => {
        const v = (l.u + t * 0.045) % 1;
        const x = -11 + v * 22;
        const past = smooth(1, 8, x);
        if (l.err && x > 1) {
          const fall = Math.min(1, (x - 1) / 7);
          put(ink, i, x * (1 - fall) + (3 + (i % 3) * 3) * fall, 4.95 + Math.sin(Math.PI * fall) * 4 - fall * 3.6, fall * 8.4, 0.9, 0.5, l.len * (1 - fall * 0.7));
        } else put(ink, i, x, 4.9, l.z, 0.45 * (1 - (l.err ? past : 0)), 0.16, l.len);
      });
      ink.instanceMatrix.needsUpdate = true;
      (beam.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.2 * Math.sin(t * 6);
      status.forEach((s, i) => (s.visible = Math.floor(t * 3) % 3 === i));

      const total = code.reduce((s, l) => s + l.w, 0);
      let left = (t * 9) % (total + 24);
      caret.visible = Math.floor(t * 3) % 2 === 0;
      code.forEach((l) => {
        const n = Math.max(0, Math.min(l.w, left));
        if (left >= 0) caret.position.set(l.x + n + 0.6, l.m.position.y, 0.8);
        left -= l.w;
        l.m.visible = n > 0.05;
        l.m.scale.x = Math.max(0.01, n);
        l.m.position.x = l.x + n / 2;
      });
      const tap = Math.floor(t * 9);
      keys.forEach((m, i) => (m.position.y = (tap * 7 + (tap % 5) * 3) % 36 === i ? 1.0 : 1.3));
    },
  };
}
