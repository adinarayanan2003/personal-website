import * as THREE from "three";

import { eras, type Era } from "@/lib/data";

import { V, lamp, seeded, smooth, solid, type Place, type PlaceKit } from "../kit";
import { box, computer, inGroup, owl } from "../objects";
import { digits, put, sprite, voxels, type Cell } from "../voxels";
import { shot } from "./shot";

const YEAR = 26;

/** The Oracle wordmark, in blocks, in its own red. */
const ORACLE = [
  "..#########....#########..........##..........##########..##............##########",
  ".###########...##########........####........###########..##...........###########",
  "###.......###..##......###......##..##......###...........##..........###.........",
  "##.........##..##.......##......##..##......##............##..........##..........",
  "##.........##..##......###.....##....##.....##............##..........###########.",
  "##.........##..##########.....##########....##............##..........##..........",
  "###.......###..#########......##########....###...........###.........###.........",
  ".###########...##...###......##........##....###########...#########...###########",
  "..#########....##.....####..##..........##....##########....########....##########",
];
const ORACLE_RED = "#c74634";
/**
 * The timeline as a road through the landscape. Each chapter is a stretch of it, as long
 * as it lasted; chapters that overlapped run side by side. Each has one monument.
 */
export function timeline(kit: PlaceKit, A: THREE.Vector3): Place {
  const { pal } = kit;
  const rnd = seeded(17);
  const now = 1970 + Date.now() / 31556952000;
  const zOf = (yr: number) => A.z + 10 - (yr - 2021) * YEAR;
  const laneX = (e: Era) => A.x + (e.lane ? 7 : -7);
  const TONE = {
    neutral: [pal[10], pal[11], pal[11]],
    "teal-dim": [pal[2], pal[3], pal[3]],
    teal: [pal[3], pal[4], pal[4]],
    warm: [pal[6], pal[7], pal[8]],
  } as const;

  const stretches = eras.map((e) => {
    const rows = Math.max(3, Math.round(((e.to ?? now) - e.from) * (YEAR / 2)));
    const cells: Cell[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < 4; c++) cells.push({ x: c - 1.5, y: rnd() * 0.7, z: -r, hex: TONE[e.tone][Math.floor(rnd() * 2)] });
    const mesh = voxels(kit, cells, 2);
    mesh.position.set(laneX(e), 0, zOf(e.from));
    return { mesh, cells, lift: 0, hex: TONE[e.tone][2] };
  });
  // What hasn't happened yet: loose blocks past today.
  const ahead = Array.from({ length: 22 }, (_, i) => {
    const m = solid(kit, pal[i % 3 ? 10 : 3], 1.5, 0.25);
    return { m, x: A.x - 7 + (rnd() - 0.5) * 8, z: zOf(now) - 3 - i * 1.7, p: rnd() * 6 };
  });
  for (let yr = 2021; yr <= 2027; yr++) {
    const n = voxels(kit, sprite(digits(yr), { "#": pal[11] }), 0.75);
    n.position.set(A.x + 19, 1.2, zOf(yr));
    n.rotation.y = 0.35;
    const tick = lamp(kit, pal[4], [22, 0.12, 0.3], 0.9);
    tick.position.set(A.x, 0.95, zOf(yr));
  }

  const WHERE: Record<string, number> = { nitc: 2021.7, dao: 2022.75, oracle: 2025.0, owly: 2026.0, stealth: Math.max(2027.0, now) };
  const spots = eras.map((e) => V(laneX(e), 3, zOf(WHERE[e.id])));
  const by = (id: string) => spots[eras.findIndex((e) => e.id === id)];

  // College: the machine the operating system ran on.
  const c = by("nitc");
  const crt = computer(kit, c.x, c.y, c.z);

  // The DAO: a sarcophagus whose lid opens on what was locked inside.
  const LID = ["..WWWWW..", ".WTWTWTW.", ".WIIIIIW.", ".WIKIKIW.", ".WTIIITW.", "WWTWIWTWW", "WTTTWTTTW", "WTWWWWWTW", "WTTTWTTTW", ".WTTWTTW.", ".WTTWTTW.", ".WWTWTWW.", "..WWWWW.."];
  const d = by("dao");
  const lid = voxels(kit, sprite(LID, { W: pal[8], T: pal[4], I: pal[12], K: pal[9] }), 0.95);
  const back = voxels(kit, sprite(LID.map((r) => r.replace(/[A-Z]/g, "B")), { B: pal[3] }, 3), 0.95);
  back.position.set(d.x, d.y, d.z - 2);
  const inside = lamp(kit, pal[5], [4.6, 9, 0.4], 2);
  inside.position.set(d.x, d.y + 5.6, d.z - 0.4);

  // Oracle: database storage, spinning.
  const o = by("oracle");
  const discs = [0, 1, 2, 3].map((i) => {
    const cells: Cell[] = [];
    for (let x = -4; x <= 4; x++)
      for (let z = -4; z <= 4; z++) {
        const r = Math.hypot(x, z);
        if (r < 4.6 && r > 2.6) for (let y = 0; y < 2; y++) cells.push({ x, y, z, hex: y ? pal[4] : pal[3] });
      }
    const m = voxels(kit, cells, 1.05);
    m.position.set(o.x, o.y + i * 2.9, o.z);
    const core = lamp(kit, pal[5], [7.4, 0.4, 7.4], 1.2);
    core.position.set(o.x, o.y + 1.75 + i * 2.9, o.z);
    return m;
  });

  // Its name on the roof, turned to where the camera stops.
  const sign = inGroup(kit, o.x, o.y + 12.6, o.z);
  sign.g.rotation.y = 0.5;
  [-3, 3].forEach((x) => box(sign.k, pal[11], [0.4, 2.4, 0.4], x, 0, 0));
  voxels(sign.k, sprite(ORACLE, { "#": ORACLE_RED }, 4), kit.narrow ? 0.23 : 0.215, 1.5).position.set(kit.narrow ? 0 : -1, 1.4, 0);

  // Owly: an owl.
  const w = by("owly");
  const bird = owl(kit);

  // In stealth: something with its shape hidden, a different set of blocks showing each moment.
  const s = by("stealth");
  const S = 6;
  const hidden: Cell[] = [];
  for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) for (let z = 0; z < S; z++) hidden.push({ x: x - 2.5, y, z: z - 2.5, hex: [pal[9], pal[10], pal[10], pal[11], pal[12]][Math.floor(rnd() * 5)] });
  const secret = voxels(kit, hidden, 1.5);
  secret.position.copy(s);
  let shuffled = -1;

  const mid = (i: number) => V(spots[i].x, 8, spots[i].z);
  return {
    slug: "eras",
    anchor: V(A.x, 0, A.z - 20),
    clear: Array.from({ length: 7 }, (_, i) => V(A.x, 0, A.z + 6 - i * YEAR)),
    rewind: 1.5,
    views: [shot(kit, V(A.x, 4, A.z - 34), [40, 50, 76], 22, 14), ...eras.map((e, i) => shot(kit, mid(i), e.id === "stealth" ? [46, 17, 14] : e.lane ? [25, 14, 44] : [27, 15, 46], 13, 11))],
    tags: eras.map((e, i) => ({
      text: e.redacted ? "Under wraps" : e.title,
      at: () => V(spots[i].x, 18.5, spots[i].z),
      // Oracle has its sign instead.
      show: (p: number) => (e.id === "oracle" ? 0 : 1 - smooth(0.4, 0.7, Math.abs(p - i))),
    })),
    update(phase, t, dt) {
      stretches.forEach((st, i) => {
        const on = phase > -0.5 && Math.round(phase) === i ? 1 : 0;
        st.lift += (on - st.lift) * (1 - Math.exp(-dt * 5));
        const mat = st.mesh.material as THREE.MeshStandardMaterial;
        mat.emissive.copy(kit.col(st.hex)).multiplyScalar((0.06 + st.lift * 0.4) * 1);
        // A slow ripple runs along the road toward today.
        st.cells.forEach((c, j) => {
          const world = st.mesh.position.z + c.z * 2;
          const wave = Math.max(0, Math.sin(world * 0.09 + t * 1.3)) ** 6;
          const h = 1.2 + c.y + wave * 0.8;
          put(st.mesh, j, c.x * 2, 0.6 + h / 2, c.z * 2, 1.86, h, 1.86);
        });
        st.mesh.instanceMatrix.needsUpdate = true;
      });
      ahead.forEach((b, i) => b.m.position.set(b.x, 1.6 + i * 0.32 + Math.sin(t * 0.8 + b.p) * 0.6, b.z));
      crt.update(t);
      const open = smooth(0.6, 1.1, phase) * (1 - smooth(1.6, 2, phase));
      lid.position.set(d.x + open * 5.5, d.y, d.z + 0.2 + open * 1.5);
      lid.rotation.y = open * 0.7;
      inside.visible = open > 0.05;
      discs.forEach((m, i) => (m.rotation.y = t * (i % 2 ? -0.3 : 0.3)));
      bird.g.position.set(w.x, w.y, w.z);
      bird.g.rotation.y = 0.25 + Math.sin(t * 0.6) * 0.35;
      bird.blink(t);
      const tick = Math.floor(t * 3);
      if (tick !== shuffled) {
        shuffled = tick;
        hidden.forEach((c, i) => put(secret, i, c.x * 1.5, c.y * 1.5 + 0.8, c.z * 1.5, rnd() > 0.42 ? 1.4 : 0.001));
        secret.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
