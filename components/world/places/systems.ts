import * as THREE from "three";

import { V, seeded, setGlow, smooth, type Place, type PlaceKit } from "../kit";
import { box, computer, envelope, inGroup, light } from "../objects";
import { sprite, voxels } from "../voxels";
import { shot } from "./shot";

/**
 * Systems: the college computer with its case open, memory lighting up as two programs
 * share it (eXPOS), and a letter asking three servers in turn for an address (DNS).
 */
export function systems(kit: PlaceKit, A: THREE.Vector3): Place {
  const { pal } = kit;
  const rnd = seeded(19);
  const X = [-20, 24].map((x) => A.x + x);
  const Z = A.z;
  const TOP = 1.4;
  const pads = [box(kit, pal[10], [40, 1, 24], X[0], 0.9, Z, 0.12), box(kit, pal[3], [34, 1, 24], X[1], 0.9, Z, 0.12)];

  // The open case, front panel leaning beside it.
  const C = inGroup(kit, X[0] + 5, TOP, Z - 3);
  box(C.k, pal[11], [22, 0.8, 10], 0, 0.4, 0);
  box(C.k, pal[11], [22, 0.8, 10], 0, 16.4, 0);
  box(C.k, pal[11], [0.8, 16, 10], -10.6, 8.4, 0);
  box(C.k, pal[11], [0.8, 16, 10], 10.6, 8.4, 0);
  box(C.k, pal[2], [21, 16, 0.6], 0, 8.4, -4.6, 0.3);
  const panel = inGroup(C.k, 15.4, 0, 3);
  panel.g.rotation.set(-0.18, -0.5, 0);
  box(panel.k, pal[11], [8, 13, 0.7], 0, 6.6, 0);
  for (let i = 0; i < 5; i++) box(panel.k, pal[9], [5.6, 0.5, 0.3], 0, 4 + i * 1.2, 0.4, 0.05);

  // Physical memory: rows of cells, each owned by one of two programs or free.
  const M = 9;
  const R = 5;
  const cells = Array.from({ length: M * R }, (_, i) => {
    const m = box(C.k, pal[10], [1, 1, 1.2], -2.6 + (i % M) * 1.35, 8.4 + Math.floor(i / M) * 1.45, -3.6, 0.2);
    return { m, owner: rnd() > 0.72 ? -1 : rnd() > 0.5 ? 0 : 1 };
  });
  const FREE = 31;
  cells[FREE].owner = -1;
  // The processor, its cooler and the kernel's own light.
  box(C.k, pal[10], [6, 6, 1], -7, 11, -4, 0.2);
  const fan = new THREE.Group();
  fan.position.set(-7, 11, -3.1);
  C.g.add(fan);
  const blades = voxels({ ...kit, scene: fan as unknown as THREE.Scene }, sprite(["##...", ".##.#", "..I##", "##.#.", "#.##."].map((r) => r), { "#": pal[11], I: pal[5] }), 0.95);
  blades.position.y = -1.9;
  const kernel = box(C.k, pal[4], [5, 3.2, 1.4], -6.6, 4, -3.6, 0.8);
  const pins = [0, 1, 2, 3].map((i) => light(C.k, pal[8], [0.5, 0.5, 0.4], -8.2 + i * 1.1, 6.3, -3.6, 1.4));
  // Two programs, asking for memory along the wires.
  const programs = [pal[5], pal[8]].map((hex, i) => box(C.k, hex, [3, 2.2, 1.6], -0.6 + i * 6, 3.4, -2.8, 0.8));
  const wires = [0, 1].map((i) => [0, 1, 2, 3, 4].map((j) => light(C.k, i ? pal[8] : pal[5], [0.4, 0.4, 0.4], -0.6 + i * 6, 4.6 + j * 0.8, -3.2, 1.6)));
  const crt = computer(kit, X[0] - 13, TOP, Z + 3);
  crt.g.rotation.y = 0.35;

  // DNS: three racks, small to large, and a letter that visits each and comes home.
  const racks = [
    { x: -11, h: 7, text: "Root" },
    { x: 0, h: 10, text: "TLD" },
    { x: 11, h: 13, text: "Authoritative" },
  ].map(({ x, h, text }, i) => {
    const r = inGroup(kit, X[1] + x, TOP, Z - 5);
    const body = box(r.k, pal[10], [7.6, h, 6], 0, h / 2, 0, 0.15);
    const units = Array.from({ length: Math.floor((h - 1) / 1.5) }, (_, j) => {
      box(r.k, pal[9], [6.6, 1.1, 0.4], 0, 1.2 + j * 1.5, 3, 0.1);
      return [0, 1, 2].map((q) => light(r.k, q ? pal[4] : pal[8], [0.45, 0.45, 0.3], 1.2 + q * 0.8, 1.2 + j * 1.5, 3.3, 1.5));
    });
    return { body, units, h, text, top: V(X[1] + x, TOP + h + 1.6, Z - 3), i };
  });
  const letter = envelope(kit, 0.4);
  const home = V(X[1] - 3, 3.6, Z + 8);
  const box1 = inGroup(kit, home.x, TOP, home.z);
  box(box1.k, pal[7], [5, 2.6, 3.4], 0, 1.3, 0, 0.3);
  box(box1.k, pal[9], [3.4, 0.4, 0.3], 0, 1.8, 1.7, 0.05);
  const reply = light(box1.k, pal[5], [1, 1, 0.3], 1.6, 0.8, 1.75, 1.8);
  const stops = [home, ...racks.map((r) => r.top), home];

  return {
    slug: "systems",
    anchor: A,
    clear: [V(X[0] - 6, 0, Z), V(X[1] + 6, 0, Z)],
    rewind: 0.8,
    views: [shot(kit, V(A.x, 8, Z), [-16, 34, 88], 16), shot(kit, V(X[0] + 2, 9, Z - 1), kit.narrow ? [12, 12, 66] : [11, 10, 58], 8, 11), shot(kit, V(X[1], 8, Z - 1), kit.narrow ? [-13, 17, 74] : [-11, 12, 56], 8, 13)],
    tags: [
      { text: "Memory", at: () => V(X[0] + 8, 19.6, Z - 5), show: (p) => 1 - smooth(0.4, 0.7, Math.abs(p)) },
      ...racks.map((r) => ({ text: r.text, at: () => V(r.top.x, r.top.y + 2.4, r.top.z), show: (p: number) => 1 - smooth(0.4, 0.7, Math.abs(p - 1)) })),
    ],
    update(phase, t) {
      const on = Math.round(phase);
      pads.forEach((b, i) => setGlow(b, on === i ? 0.4 : 0.12, undefined, kit));
      crt.update(t);
      fan.rotation.z = -t * 5;
      setGlow(kernel, 0.7 + Math.sin(t * 3) * 0.25, undefined, kit);
      pins.forEach((p, i) => (p.visible = Math.floor(t * 6) % 4 === i));

      // A page fault: the search runs over the cells, finds the free one and takes it.
      const c = (t * 0.16) % 1;
      const seek = Math.floor(smooth(0.25, 0.6, c) * FREE);
      cells.forEach(({ m, owner }, i) => {
        const mine = i === FREE && c > 0.6;
        const looking = c > 0.25 && c < 0.6 && i === seek;
        const hex = looking ? pal[12] : mine ? pal[5] : owner < 0 ? pal[10] : owner ? pal[8] : pal[4];
        const pulse = owner < 0 ? 0 : 0.18 * Math.sin(t * 2 + i * 0.7);
        setGlow(m, looking || mine ? 1.3 : owner < 0 ? 0.1 : 0.5 + pulse, hex, kit);
        m.scale.z = 1.2 + (mine ? 1.2 : owner < 0 ? 0 : 0.5 + pulse * 2);
      });
      setGlow(programs[0], c > 0.12 && c < 0.6 ? 0.9 + Math.sin(t * 14) * 0.6 : 0.7, undefined, kit);
      wires.forEach((w, i) => w.forEach((m, j) => (m.visible = (Math.floor(t * 7) + i * 2) % 5 === j)));

      const s = (t * 0.32) % (stops.length - 1 + 0.6);
      const leg = Math.min(stops.length - 2, Math.floor(s));
      const f = smooth(0.12, 0.88, Math.min(1, s - leg));
      letter.position.copy(stops[leg]).lerp(stops[leg + 1], f);
      letter.position.y += Math.sin(Math.PI * f) * 6 + (leg === 0 && f === 0 ? 1 : 0);
      letter.rotation.set(0, Math.sin(Math.PI * f) * 0.5, Math.sin(Math.PI * 2 * f) * -0.25);
      racks.forEach((r, i) => {
        const here = leg === i ? smooth(0.8, 1, f) : leg === i + 1 ? 1 - smooth(0, 0.25, f) : 0;
        setGlow(r.body, 0.15 + here * 0.7, here > 0.5 ? pal[3] : pal[10], kit);
        r.units.forEach((u, j) => u.forEach((m, q) => (m.visible = Math.sin(t * (3 + here * 9) + j * 2.3 + q * 1.7 + i) > -0.2)));
      });
      reply.visible = s > stops.length - 1.15;
    },
  };
}
