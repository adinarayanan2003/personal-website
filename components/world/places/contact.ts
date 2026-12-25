import * as THREE from "three";

import { V, lamp, ring, fade, seeded, smooth, type Place, type PlaceKit } from "../kit";
import { box, envelope, inGroup } from "../objects";
import { sprite, voxels, type Cell } from "../voxels";
import { shot } from "./shot";

const NAME = ["###.##..###", "#.#.#.#..#.", "###.#.#..#.", "#.#.#.#..#.", "#.#.##..###"];
/** Seconds between letters. */
const EVERY = 4;

/**
 * The landing: a mailbox at the end of the road, with a name on its side. Letters fly in
 * one after another; the door drops open, takes one, shuts, and the flag goes up.
 */
export function contact(kit: PlaceKit, A: THREE.Vector3): Place {
  const { pal } = kit;
  const rnd = seeded(91);
  const C = 1.05;
  const DEEP = 14;

  // A post in the grass, with stepping stones leading up to it.
  box(kit, pal[6], [2.4, 9, 2.4], A.x, 5, A.z, 0.2);
  box(kit, pal[7], [6, 1.2, 11], A.x, 9.2, A.z, 0.2);
  const tufts: Cell[] = [];
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 2.5 + rnd() * 10;
    const h = 1 + Math.floor(rnd() * 3 * (1 - r / 14));
    for (let y = 0; y <= h; y++) tufts.push({ x: Math.round(Math.cos(a) * r), y, z: Math.round(Math.sin(a) * r), hex: pal[y === h ? 4 : 3] });
  }
  voxels(kit, tufts, 0.8).position.set(A.x, 1, A.z);
  [16, 22, 28.5].forEach((z, i) => box(kit, pal[10], [6 - i * 0.4, 0.6, 3.6], A.x + 1 + i * 2.2, 1, A.z + z, 0.15).rotation.set(0, 0.2 - i * 0.25, 0));

  // The box itself: a hollow arch, open at the front.
  const { g, k } = inGroup(kit, A.x, 9.8, A.z);
  const inside = (x: number, y: number) => y >= 0 && (y <= 4 ? Math.abs(x) <= 4 : Math.hypot(x, y - 4) <= 4.45);
  const body: Cell[] = [];
  const front: Cell[] = [];
  for (let x = -4; x <= 4; x++)
    for (let y = 0; y <= 8; y++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      for (let z = 0; z < DEEP; z++) if (edge || z === 0) body.push({ x, y, z: z - (DEEP - 1) / 2, hex: pal[z === DEEP - 1 || z === 0 ? 4 : 3] });
      front.push({ x, y, z: 0, hex: pal[edge ? 4 : 3] });
    }
  voxels(k, body, C).position.y = C / 2;
  const glow = lamp(k, pal[8], [6.4, 6, 0.3], 1.5);
  glow.position.set(0, 4.4, -5.8);
  const name = voxels(k, sprite(NAME, { "#": pal[12] }), 0.7);
  name.rotation.y = Math.PI / 2;
  name.position.set(4.75, 1.5, -2.6);

  const door = inGroup(k, 0, 0.4, (DEEP / 2) * C + 0.1);
  voxels(door.k, front, C).position.y = 0.2;
  box(door.k, pal[12], [2, 0.7, 0.8], 0, 6.6, 0.8, 0.3);

  const flag = inGroup(k, 5.5, 5.4, 6);
  box(flag.k, pal[7], [0.6, 6.4, 0.7], 0, 3, 0, 0.3);
  box(flag.k, pal[8], [0.6, 2.6, 3.6], 0, 5, 1.7, 0.6);

  // The queue in the air: each letter spends three turns flying in, then one going inside.
  const mouth = V(A.x, 14.6, A.z + 17);
  const flight = new THREE.CatmullRomCurve3([V(A.x - 58, 46, A.z - 46), V(A.x - 26, 36, A.z - 22), V(A.x - 17, 24, A.z + 8), mouth], false, "centripetal");
  const letters = [0, 1, 2].map(() => envelope(kit, 0.6));
  const pop = ring(kit, pal[8], 6, 6.3);

  return {
    slug: "contact",
    anchor: A,
    views: [shot(kit, V(A.x, 12, A.z), [6, 30, 86], 14), shot(kit, V(A.x, 12.5, A.z + 2), kit.narrow ? [42, 10, 52] : [40, 9, 40], 11, 11)],
    update(_phase, t) {
      const c = (t % EVERY) / EVERY;
      const turn = Math.floor(t / EVERY);
      const open = smooth(0.3, 0.42, c) * (1 - smooth(0.74, 0.82, c));
      door.g.rotation.x = open * 1.9;
      (glow.material as THREE.MeshBasicMaterial).opacity = 0.25 + open * 0.75;
      // Down as the next letter comes in, up with a little overshoot once it has landed.
      const up = 1 - smooth(0.2, 0.32, c) + smooth(0.82, 0.88, c);
      const spring = c > 0.82 ? Math.sin((c - 0.82) * 60) * Math.exp(-(c - 0.82) * 24) * 0.5 : 0;
      flag.g.rotation.x = -1.5 * (1 - Math.min(1, up)) + spring;
      // The box gives a small jolt as it shuts.
      const jolt = c > 0.8 ? Math.sin((c - 0.8) * 70) * Math.exp(-(c - 0.8) * 26) : 0;
      g.rotation.z = jolt * 0.05;
      g.position.y = 9.8 + Math.abs(jolt) * 0.5;

      letters.forEach((m, i) => {
        const age = (((turn + i) % 3) + c) / 3; // 0 far away, 1 delivered
        const fly = Math.min(1, age / 0.86);
        flight.getPoint(1 - (1 - fly) ** 1.6, m.position);
        const last = age > 2 / 3;
        const enter = last ? smooth(0.58, 0.74, c) : 0;
        m.position.z -= enter * 17;
        m.position.y += Math.sin(t * 2.2 + i * 2) * 0.9 * (1 - fly);
        m.rotation.set(0, (1 - fly) * 0.9, Math.sin(t * 2.6 + i) * 0.22 * (1 - fly));
        m.visible = !(last && c > 0.76);
      });
      const k2 = smooth(0.8, 1, c);
      pop.position.set(A.x, 1.6, A.z);
      pop.scale.setScalar(1 + k2 * 2);
      fade(pop, c > 0.8 ? 0.7 * (1 - k2) : 0);
    },
  };
}
