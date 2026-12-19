import * as THREE from "three";

import { V, between, fade, ring, rod, setGlow, smooth, solid, type Place, type PlaceKit } from "../kit";

/**
 * Project eXPOS: an operating system assembles from the BIOS up. Then two processes'
 * page tables map their virtual pages onto a field of physical memory frames, and a miss
 * raises a page fault that searches for a free frame, takes it and updates the table.
 */
export function expos(kit: PlaceKit, anchor: THREE.Vector3): Place {
  const { pal } = kit;
  const A = anchor;

  // From scratch: BIOS, kernel, user programs, stacked.
  const bios = solid(kit, pal[10], [14, 1.2, 14], 0.2);
  const kernel = solid(kit, pal[3], [11, 1.2, 11], 0.3);
  const progs = [-3, 0, 3].map(() => solid(kit, pal[11], [2, 2, 2], 0.25));

  // Virtual memory: two page tables (P1 teal, P2 warm) and the physical frames.
  const SLOTS = 7;
  const tables = [
    { x: -20, z: -4, hex: pal[4] },
    { x: -20, z: 4, hex: pal[8] },
  ].map((tb, ti) =>
    Array.from({ length: SLOTS }, (_, i) => {
      const m = solid(kit, pal[9], [3.2, 1.2, 3], 0.2);
      m.position.set(A.x + tb.x, 5 + i * 1.8, A.z + tb.z);
      return { m, hex: tb.hex, table: ti, i };
    }),
  );
  const COLS = 8;
  const ROWS = 6;
  const frames = Array.from({ length: COLS * ROWS }, (_, k) => {
    const m = solid(kit, pal[9], [2, 0.6, 2], 0.15);
    m.position.set(A.x + 6 + (k % COLS) * 2.6, 0.6, A.z - 6.5 + Math.floor(k / COLS) * 2.6);
    return m;
  });
  // Which frame each slot maps to (-1: not in memory). P1 slot 4 is the one that faults.
  const FAULT = { table: 0, slot: 4, frame: 29 };
  const maps = [
    [3, 10, 17, 22, -1, 36, 41],
    [6, 13, 1, -1, 25, 44, 32],
  ];
  const beams = tables.flatMap((tb) => tb.map((s) => ({ s, m: rod(kit, s.hex, 0.05, 1.2) })));
  const faultBeam = rod(kit, pal[5], 0.09, 2);
  const search = ring(kit, pal[5], 1.2, 1.5);

  const top = (m: THREE.Mesh) => m.position.clone().add(V(0, m.scale.y / 2, 0));

  return {
    slug: "expos",
    anchor,
    views: [
      { cam: V(34, 40, 80), look: V(2, 6, 0) },
      { cam: V(-30, 26, 44), look: V(0, 5, 0) },
      { cam: V(-46, 38, 38), look: V(0, 8, 0) },
      { cam: V(40, 46, 42), look: V(6, 6, 0) },
    ].map(({ cam, look }) => ({ cam: cam.add(anchor), look: look.add(anchor) })),
    tags: [
      { text: "BIOS", at: () => bios.position.clone().add(V(-8, 1, 7)), show: (p) => smooth(-0.4, 0, p) * (1 - smooth(0.7, 1, p)) },
      { text: "Kernel", at: () => kernel.position.clone().add(V(-6, 1.5, 6)), show: (p) => smooth(-0.3, 0.1, p) * (1 - smooth(0.7, 1, p)) },
      { text: "Page tables", at: () => V(A.x - 20, 19, A.z), show: (p) => smooth(0.6, 0.9, p) * (1 - smooth(2.3, 2.6, p)) },
      { text: "Physical memory", at: () => V(A.x + 15, 3, A.z + 9), show: (p) => smooth(0.6, 0.9, p) * (1 - smooth(2.3, 2.6, p)) },
      { text: "Page fault", at: () => top(tables[FAULT.table][FAULT.slot].m).add(V(0, 1.4, 0)), show: (p) => smooth(1.25, 1.4, p) * (1 - smooth(1.9, 2.1, p)) },
    ],
    update(phase, t) {
      // Assemble from the ground up as the camera arrives.
      const b = smooth(-1.9, -1.4, phase);
      const k = smooth(-1.5, -1, phase);
      const u = smooth(-1.1, -0.6, phase);
      bios.position.set(A.x, -1 + b * 2.6, A.z);
      kernel.position.set(A.x, -1 + k * 4.4, A.z);
      setGlow(kernel, 0.3 + smooth(-0.4, 0, phase) * 0.7, phase > -0.2 ? pal[4] : pal[3], kit);
      progs.forEach((p, i) => {
        p.position.set(A.x - 3 + i * 3, 4.8 + u * 2 + Math.sin(t * 1.5 + i) * 0.2, A.z);
        p.visible = u > 0.02;
        p.scale.setScalar(2 * u);
      });

      // Virtual memory: tables fill, frames take their owners' colours, mappings appear.
      const vm = smooth(0.6, 1.1, phase);
      const fault = smooth(1.3, 1.45, phase); // the miss
      const found = smooth(1.75, 1.95, phase); // a free frame is taken
      tables.forEach((tb, ti) =>
        tb.forEach((s) => {
          const target = maps[ti][s.i];
          const isFault = ti === FAULT.table && s.i === FAULT.slot;
          const mapped = target >= 0 || (isFault && found > 0.5);
          const hex = isFault && fault > 0.5 && found < 0.5 ? pal[8] : mapped ? s.hex : pal[9];
          setGlow(s.m, vm * (isFault && fault > 0.5 && found < 0.5 ? 1.3 + Math.sin(t * 10) * 0.5 : mapped ? 0.6 : 0.15), vm > 0.3 ? hex : pal[9], kit);
          s.m.scale.set(3.2, 1.2 * (0.2 + 0.8 * vm), 3);
        }),
      );
      frames.forEach((f, i) => {
        let owner = -1;
        maps.forEach((m, ti) => m.includes(i) && (owner = ti));
        const taken = i === FAULT.frame && found > 0.5;
        const hex = owner >= 0 ? tables[owner][0].hex : taken ? pal[5] : pal[9];
        const h = owner >= 0 ? 0.6 + vm * 1.6 : taken ? 0.6 + found * 3 : 0.6;
        f.scale.set(2, h, 2);
        f.position.y = h / 2;
        setGlow(f, owner >= 0 ? vm * 0.55 : taken ? 1.4 : 0.15, owner >= 0 && vm > 0.3 ? hex : taken ? hex : pal[9], kit);
      });
      beams.forEach(({ s, m }) => {
        const target = maps[s.table][s.i];
        if (target < 0 || vm < 0.05) {
          m.visible = false;
          return;
        }
        const from = top(s.m);
        between(m, from, from.clone().lerp(top(frames[target]), vm));
        (m.material as THREE.MeshBasicMaterial).opacity = 0.55;
      });

      // Page fault: a search sweeps the free frames, then the mapping lands.
      const sweeping = fault > 0.5 && found < 1;
      fade(search, sweeping ? 0.9 : 0);
      if (sweeping) {
        const s = smooth(1.45, 1.8, phase);
        const k = Math.min(frames.length - 1, Math.floor(s * (FAULT.frame + 1)));
        search.position.copy(frames[k].position).add(V(0, 0.1, 0));
        search.scale.setScalar(1 + Math.sin(t * 8) * 0.1);
      }
      const slot = tables[FAULT.table][FAULT.slot].m;
      if (found > 0) between(faultBeam, top(slot), top(slot).lerp(top(frames[FAULT.frame]), found));
      else faultBeam.visible = false;
    },
  };
}
