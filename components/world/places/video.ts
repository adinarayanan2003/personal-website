import * as THREE from "three";

import { V, ring, fade, setGlow, smooth, type Place, type PlaceKit } from "../kit";
import { box, inGroup, light, limb } from "../objects";
import { sprite, voxels } from "../voxels";
import { shot } from "./shot";

const PICTURES = [
  ["TTTTTTTTT", "TTTTTTOOT", "TTTTTTOOT", "TTGTTTTTT", "TGGGTTGTT", "GGGGGGGGG", "GGGGGGGGG"],
  ["DDDDDDDDD", "DDDIIIDDD", "DDDIIIDDD", "DDDDIDDDD", "DDOOOOODD", "DDOOOOODD", "DDOOOOODD"],
  ["TTTTTTTTT", "TTTTTTTTT", "TOOOOOTTT", "TOIOIOOOT", "OOOOOOOOO", "GKGGGGKGG", "GGGGGGGGG"],
  ["DDDDDDDDD", "DDDTTTDDD", "DDTTITTDD", "DDTITITDD", "DDTTITTDD", "DDDTTTDDD", "DDDDDDDDD"],
  ["GGGGGGGGG", "GTTTTTTTG", "GTIITTTTG", "GTTTIITTG", "GTTTTTIIG", "GTTTTTTTG", "GGGGGGGGG"],
];

/**
 * Agentic Video Editor: a strip of film as long as a bus, and a robot arm that takes the
 * commands: trim, cut, title, grade. Then the pieces close up and wind onto a reel.
 */
export function video(kit: PlaceKit, A: THREE.Vector3): Place {
  const { pal } = kit;
  const CELL = 0.95;
  const W = 11 * CELL;
  const Y = 3;
  const FRONT = 1.2;

  box(kit, pal[9], [66, 1, 20], A.x, 0.9, A.z - 2, 0.1);
  box(kit, pal[10], [64, 0.8, 3], A.x, 1.8, A.z, 0.15);
  [-10.6, -8.4].forEach((z) => box(kit, pal[11], [64, 0.4, 0.4], A.x, 1.6, A.z + z, 0.2));

  // Five frames of film: black stock with sprocket holes, and a picture in relief.
  const frames = PICTURES.map((pic, i) => {
    const { g, k } = inGroup(kit, A.x, Y, A.z);
    const stock = ["#.##.##.##.", "###########", ...pic.map(() => "###########"), "###########", "#.##.##.##."];
    voxels(k, sprite(stock, { "#": pal[10] }), CELL);
    const art = voxels(k, sprite(pic, { T: pal[3], G: pal[4], O: pal[8], I: pal[12], K: pal[9], D: pal[2] }), CELL);
    art.position.set(0, CELL * 2, CELL * 0.6);
    return { g, art, home: (i - 2) * W };
  });
  const title = [5, 3].map((w, i) => light(frames[2].g ? { ...kit, scene: frames[2].g as unknown as THREE.Scene } : kit, pal[12], [w, 0.8, 0.5], -1 + (w - 5) / 2, 3.4 - i * 1.3 + 0.4, 1.6, 1.1));

  // The arm: a base on rails, two joints and a pair of shears.
  const base = inGroup(kit, A.x, 1.6, A.z - 9.5);
  box(base.k, pal[7], [5, 1.6, 4], 0, 1, 0);
  box(base.k, pal[10], [3, 2, 3], 0, 2.6, 0);
  const lower = box(kit, pal[8], [1, 1, 1], 0, 0, 0, 0.3);
  const upper = box(kit, pal[8], [1, 1, 1], 0, 0, 0, 0.3);
  const elbow = box(kit, pal[10], [2.4, 2.4, 2.4], 0, 0, 0, 0.3);
  const wrist = inGroup(kit);
  box(wrist.k, pal[10], [2.2, 1.6, 2.2], 0, 1.4, 0, 0.3);
  const eye = light(wrist.k, pal[5], [0.7, 0.7, 0.3], 0, 1.5, 1.2, 2);
  const blades = [-1, 1].map((s) => {
    const p = inGroup(wrist.k, 0, 0.6, 0);
    box(p.k, pal[12], [0.5, 3.6, 0.7], s * 0.3, -1.8, 0, 0.3);
    return { g: p.g, s };
  });
  const spark = ring(kit, pal[5], 1, 1.12);
  spark.rotation.x = 0;

  // The reel the finished cut winds onto.
  const reel = inGroup(kit, A.x + 37, 9.5, A.z);
  const REEL = ["...#####...", "..#######..", ".##..#..##.", "###..#..###", "#####I#####", "#####I#####", "#####I#####", "###..#..###", ".##..#..##.", "..#######..", "...#####..."];
  const wheel = voxels(reel.k, sprite(REEL, { "#": pal[4], I: pal[8] }, 2), 1.15);
  const hub = new THREE.Group();
  reel.g.add(hub);
  hub.add(wheel);
  wheel.position.y = -5.75;
  box(kit, pal[10], [1.4, 10, 1.4], A.x + 37, 5, A.z - 2.4);
  const lamps = [0, 1, 2, 3].map((i) => light(kit, pal[5], [0.7, 0.7, 0.7], A.x - 24 + i * 16, 16, A.z - 4, 1.6));

  const T = V(0, 0, 0);
  const S = V(0, 0, 0);
  const E = V(0, 0, 0);
  // Where the arm goes, in story time: trim, cut, title, grade.
  const jobs = [
    { at: 0.62, x: -1.5 * W },
    { at: 0.9, x: 0.5 * W },
    { at: 1.18, x: 0 },
    { at: 1.46, x: 1.2 * W },
  ];

  return {
    slug: "agentic-video-editor",
    anchor: A,
    clear: [V(A.x - 28, 0, A.z), V(A.x + 30, 0, A.z)],
    rewind: 0.9,
    views: [
      shot(kit, V(A.x, 8, A.z), [-22, 28, 84], 15),
      shot(kit, V(A.x + 4, 9.5, A.z), [18, 10, 58], 13, 10),
      shot(kit, V(A.x + 3, 9.5, A.z), [-12, 8, 48], 12, 10),
      shot(kit, V(A.x + 28, 9.5, A.z), [14, 9, 58], 7, 10),
    ],
    tags: [
      { text: "Agent", at: () => V(E.x, E.y + 3, E.z), show: (p) => smooth(-0.4, 0, p) * (1 - smooth(0.35, 0.5, p)) },
      ...["Trim", "Cut", "Add title", "Grade warm"].map((text, i) => ({
        text,
        at: () => V(A.x + jobs[i].x, 20.5, A.z),
        show: (p: number) => smooth(jobs[i].at - 0.16, jobs[i].at - 0.08, p) * (1 - smooth(jobs[i].at + 0.1, jobs[i].at + 0.18, p)),
      })),
      { text: "Export", at: () => V(A.x + 37, 18, A.z), show: (p) => smooth(1.8, 2, p) },
    ],
    update(phase, t) {
      const trim = smooth(0.62, 0.72, phase);
      const cut = smooth(0.9, 1, phase);
      const titled = smooth(1.18, 1.28, phase);
      const graded = smooth(1.46, 1.56, phase);
      const join = smooth(1.65, 1.85, phase);
      const wind = smooth(1.75, 2, phase);
      const gap = 3.2 * cut * (1 - join);
      frames.forEach((f, i) => {
        const roll = wind * (Math.sin(t * 0.8) * 0.25 + 1.2);
        f.g.position.set(A.x + f.home + (i > 2 ? gap / 2 : -gap / 2) + (join - (1 - join) * 0) * roll, Y, A.z);
        // The trimmed frame drops off the front.
        if (i === 0) {
          f.g.position.x -= trim * 3;
          f.g.position.y = Y - trim * 1.6;
          f.g.rotation.z = trim * 0.35;
          f.g.rotation.x = -trim * 0.2;
        }
      });
      (frames[3].art.material as THREE.MeshStandardMaterial).emissive.copy(kit.col(pal[8])).multiplyScalar(graded * 0.75);
      title.forEach((m, i) => {
        m.scale.x = Math.max(0.01, (i ? 3 : 5) * titled);
        m.visible = titled > 0.02;
      });

      // Idle, the arm sways; with a job, it goes there, bites, and moves on.
      let x = Math.sin(t * 0.6) * 5;
      let dip = 0;
      jobs.forEach((j, i) => {
        const from = i ? jobs[i - 1].at + 0.1 : 0.2;
        x = THREE.MathUtils.lerp(x, j.x, smooth(from, j.at - 0.08, phase));
        dip = Math.max(dip, smooth(j.at - 0.1, j.at, phase) * (1 - smooth(j.at + 0.04, j.at + 0.12, phase)));
      });
      x = THREE.MathUtils.lerp(x, 26 + Math.sin(t) * 1.5, smooth(1.6, 1.9, phase));
      T.set(A.x + x, 17.6 - dip * 3.4 + Math.sin(t * 1.4) * 0.3, A.z + FRONT);
      S.set(A.x + x * 0.96, 5, A.z - 9.5);
      base.g.position.x = S.x;
      // Two equal bones: the elbow sits above the midpoint, square to the line between.
      const d = Math.min(21, S.distanceTo(T));
      const rise = Math.sqrt(Math.max(0, 11 * 11 - (d / 2) ** 2));
      const dy = T.y - S.y;
      const dz = T.z - S.z;
      const n = Math.hypot(dy, dz);
      E.set((S.x + T.x) / 2, (S.y + T.y) / 2 + (dz / n) * rise, (S.z + T.z) / 2 - (dy / n) * rise);
      limb(lower, S, E, 1.5);
      const hand = V(T.x, T.y + 2.4, T.z);
      limb(upper, E, hand, 1.2);
      elbow.position.copy(E);
      wrist.g.position.copy(T);
      const open = 0.42 * (1 - dip) + 0.05;
      blades.forEach((b) => (b.g.rotation.z = b.s * open));
      setGlow(lower, 0.3 + dip * 0.5, undefined, kit);
      (eye.material as THREE.MeshBasicMaterial).opacity = 0.6 + 0.4 * Math.sin(t * 5);
      const hit = Math.max(0, ...jobs.map((j) => (phase >= j.at ? 1 - (phase - j.at) / 0.14 : 0)));
      spark.position.set(T.x, T.y - 3.4, T.z + 1.4);
      spark.scale.setScalar(0.8 + (1 - hit) * 2);
      fade(spark, hit);

      hub.rotation.z = -t * (0.2 + wind * 2.4);
      lamps.forEach((l, i) => ((l.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.6 * Math.max(0, Math.sin(t * 3 - i))));
    },
  };
}
