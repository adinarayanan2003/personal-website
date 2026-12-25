import * as THREE from "three";

import { V, lamp, seeded, setGlow, smooth, type Place, type PlaceKit } from "../kit";
import { box, inGroup, light, owl } from "../objects";
import { sprite, voxels, type Cell } from "../voxels";
import { shot } from "./shot";

/**
 * Owly: a small film set run by an owl. It walks the floor from a wall of ads that work,
 * to the shoot, to the edit, to the billboard the finished ad goes up on.
 */
export function owly(kit: PlaceKit, A: THREE.Vector3): Place {
  const { pal } = kit;
  const rnd = seeded(53);
  const X = [-36, -12, 12, 36].map((x) => A.x + x);
  const Z = A.z;

  // The floor, with the rails a camera dolly runs on.
  box(kit, pal[9], [98, 1, 26], A.x, 0.9, Z, 0.1);
  [9.4, 11].forEach((z) => box(kit, pal[11], [96, 0.3, 0.3], A.x, 1.6, Z + z, 0.2));
  for (let i = 0; i < 32; i++) box(kit, pal[10], [0.6, 0.2, 2.6], A.x - 46.5 + i * 3, 1.45, Z + 10.2, 0.1);

  // Ideation: ads pinned to a wall. The ones that work light up.
  const wall = inGroup(kit, X[0], 1.4, Z - 6);
  box(wall.k, pal[6], [19, 13, 0.8], 0, 7.5, 0, 0.15);
  [-9.6, 9.6].forEach((x) => box(wall.k, pal[7], [0.7, 14.4, 1.2], x, 7.2, 0, 0.2));
  [0.7, 14.2].forEach((y) => box(wall.k, pal[7], [19.6, 0.7, 1.2], 0, y, 0, 0.2));
  const ADS = [
    ["TTTTT", "TTWTT", "TWWWT", "TTWTT", "IIIIT", "OOTTT"],
    ["OOOOO", "OIIIO", "OIOIO", "OIIIO", "OOOOO", "TTTOO"],
    ["IIIII", "ITTTI", "ITITI", "ITTTI", "IIIII", "OOOII"],
    ["TTTTT", "TOTOT", "TTTTT", "TOOOT", "TTTTT", "IITTT"],
  ];
  const ads = Array.from({ length: 8 }, (_, i) => {
    const works = i === 1 || i === 4 || i === 6;
    const m = voxels(wall.k, sprite(ADS[(i * 3) % 4], { T: pal[works ? 4 : 3], O: pal[8], W: pal[12], I: pal[works ? 12 : 11] }), 0.72);
    const at = V(-6.6 + (i % 4) * 4.4, i < 4 ? 8.4 : 2.4, 0.8);
    m.position.copy(at);
    return { m, at, works, p: rnd() * 6 };
  });

  // The shoot: a product on a plinth under two lights, in front of a painted sky.
  const set = inGroup(kit, X[1], 1.4, Z - 5);
  const sky: Cell[] = [];
  for (let x = 0; x < 17; x++) for (let y = 0; y < 12; y++) {
    const sun = Math.hypot(x - 11.5, y - 7.5) < 2.4;
    const hill = y < 3 + Math.sin(x * 0.55) * 1.4;
    sky.push({ x: x - 8, y, z: 0, hex: sun ? pal[8] : hill ? pal[3] : y > 8 ? pal[2] : pal[6] });
  }
  voxels(set.k, sky, 1).position.set(0, 0.6, -2);
  box(set.k, pal[11], [5, 3, 4], 0, 1.5, 3);
  const product = voxels(set.k, sprite(["..T..", "..T..", ".III.", "TTTTT", "TOOOT", "TOIOT", "TOOOT", "TTTTT"], { T: pal[4], I: pal[12], O: pal[8] }, 3), 0.62);
  product.position.set(0, 3.4, 3);
  const spots = [-1, 1].map((s) => {
    const st = inGroup(set.k, s * 9, 0, 4);
    box(st.k, pal[10], [0.4, 11, 0.4], 0, 5.5, 0);
    box(st.k, pal[10], [2.6, 0.4, 2.6], 0, 0.2, 0);
    const head = inGroup(st.k, 0, 11.4, 0);
    box(head.k, pal[9], [2.6, 2.6, 2], 0, 0, 0, 0.4);
    const bulb = light(head.k, pal[12], [2, 2, 0.3], 0, 0, 1.1, 1.3);
    head.g.rotation.set(0.5, -s * 0.9, 0);
    return bulb;
  });

  // The film camera, on the dolly: it follows the owl.
  const cam = inGroup(kit, X[1], 1.6, Z + 10.2);
  box(cam.k, pal[10], [4, 0.7, 3], 0, 0.6, 0);
  box(cam.k, pal[11], [0.6, 3.4, 0.6], 0, 2.4, 0);
  box(cam.k, pal[11], [2, 2.2, 3.6], 0, 5, 0, 0.3);
  box(cam.k, pal[9], [1.2, 1.2, 1.4], 0, 5, -2.4, 0.4);
  const rec = light(cam.k, pal[8], [0.4, 0.4, 0.4], 0.8, 6.3, 1.6, 2.2);
  const reels = [-0.9, 1.1].map((z) => {
    const r = voxels(cam.k, sprite([".###.", "#.#.#", "#####", "#.#.#", ".###."], { "#": pal[10] }), 0.46);
    const pivot = new THREE.Group();
    pivot.position.set(0, 7.2, z);
    pivot.rotation.y = Math.PI / 2;
    r.position.y = -0.92;
    const spin = new THREE.Group();
    spin.add(r);
    pivot.add(spin);
    cam.g.add(pivot);
    return spin;
  });

  // The edit: a big monitor with a cut on it, and pieces that trim, recolour and slide in.
  const desk = inGroup(kit, X[2], 1.4, Z - 5);
  box(desk.k, pal[10], [19, 11.5, 1.4], 0, 9, 0, 0.2);
  box(desk.k, pal[9], [17.4, 10, 0.3], 0, 9, 0.7, 0.05);
  box(desk.k, pal[10], [2, 3.6, 1.2], 0, 2, -0.4);
  box(desk.k, pal[10], [8, 0.6, 5], 0, 0.3, 0);
  const view = voxels(desk.k, sprite(["TTTTTTTTTT", "TTTTTTTOOT", "TTTIITTOOT", "TTTIITTTTT", "GGIIIIGGGG", "GGGIIGGGGG"], { T: pal[3], O: pal[8], I: pal[12], G: pal[2] }), 0.86);
  view.position.set(0, 8.4, 1);
  const grade = lamp(desk.k, pal[8], [8.6, 5.2, 0.2], 1);
  grade.position.set(0, 10.55, 1.6);
  const bits = [
    { x: -6.2, w: 4, hex: pal[4] },
    { x: -1.4, w: 4.6, hex: pal[3] },
    { x: 3, w: 3.4, hex: pal[8] },
    { x: 6.6, w: 2.8, hex: pal[4] },
  ].map((b) => ({ ...b, m: box(desk.k, b.hex, [b.w, 1.5, 0.7], b.x, 6, 1.2, 0.5) }));
  const head = light(desk.k, pal[12], [0.25, 2.6, 0.5], 0, 6, 1.5, 1.3);

  // Published: the ad goes up on a billboard, and the numbers climb beside it.
  const sign = inGroup(kit, X[3], 1.4, Z - 6);
  [-6, 6].forEach((x) => box(sign.k, pal[10], [0.9, 8, 0.9], x, 4, 0));
  box(sign.k, pal[10], [18.6, 10.4, 1], 0, 11.6, 0, 0.2);
  const poster = voxels(
    sign.k,
    sprite(["TTTTTTTTTTTTTTTT", "TTTTTTTTTTTTOOTT", "TTIITTTTTTTOOOOT", "TTIITTWWWWWTOOTT", "TIIIITTTTTTTTTTT", "TOOOOTWWWTTTTTTT", "TOIIOTTTTTTTTTTT", "TOOOOTWWWWWWTTTT", "GGGGGGGGGGGGGGGG"], { T: pal[3], O: pal[8], I: pal[12], W: pal[11], G: pal[4] }),
    1.08,
  );
  const sheen = [-8, -4, 0, 4, 8].map((x) => light(sign.k, pal[12], [0.6, 0.6, 1.4], x, 17.4, 1, 1.3));
  const bars = Array.from({ length: 5 }, (_, i) => box(sign.k, i > 2 ? pal[8] : pal[4], [1.5, 1, 1.5], -4 + i * 2, 1, 6.5, 0.6));
  // What worked travels back to the wall for the next campaign.
  const back = Array.from({ length: 9 }, () => lamp(kit, pal[5], 0.6, 2));

  const boss = owl(kit, true);
  boss.g.scale.setScalar(0.78);
  const clap = inGroup(boss.g ? { ...kit, scene: boss.g as unknown as THREE.Scene } : kit, 5.6, 4.6, 3);
  box(clap.k, pal[9], [4, 2.8, 0.4], 0, 0, 0, 0.4);
  [-1.2, 0, 1.2].forEach((x) => box(clap.k, pal[12], [0.6, 0.5, 0.5], x, 1.1, 0, 0.2));
  const arm = inGroup(clap.k, -2, 1.6, 0);
  box(arm.k, pal[12], [4, 0.6, 0.4], 2, 0.2, 0, 0.2);
  [0.8, 2, 3.2].forEach((x) => box(arm.k, pal[9], [0.5, 0.62, 0.45], x, 0.2, 0, 0.2));

  const mid = (i: number) => V(X[i], 8.5, Z - 2);
  return {
    slug: "owly",
    anchor: A,
    clear: [V(A.x - 34, 0, Z), V(A.x + 34, 0, Z)],
    rewind: 1.2,
    views: [
      shot(kit, V(A.x, 6, Z), [-24, 34, 92], 16),
      shot(kit, mid(0), [13, 11, 50], 7, 10),
      shot(kit, mid(1), [-9, 10, 50], 7, 10),
      shot(kit, mid(2), [12, 10, 50], 7, 10),
      shot(kit, V(X[3], 10, Z - 2), [-12, 7, 54], 7, 11),
    ],
    tags: [
      { text: "Ads that work", at: () => V(X[0], 18, Z - 6), show: (p) => 1 - smooth(0.4, 0.7, Math.abs(p)) },
      { text: "The shoot", at: () => V(X[1], 16.5, Z - 6), show: (p) => 1 - smooth(0.4, 0.7, Math.abs(p - 1)) },
      { text: "Trim · grade · B-roll", at: () => V(X[2], 18.5, Z - 6), show: (p) => 1 - smooth(0.4, 0.7, Math.abs(p - 2)) },
      { text: "Published", at: () => V(X[3], 21, Z - 6), show: (p) => 1 - smooth(0.4, 0.7, Math.abs(p - 3)) },
    ],
    update(phase, t) {
      // The owl hops to each station a beat ahead of the camera, then turns back to look at you.
      const p = Math.max(0, Math.min(3, phase));
      const leg = Math.floor(Math.min(2.999, p));
      const go = smooth(0.1, 0.8, p - leg);
      const walking = go > 0.01 && go < 0.99;
      const x = X[leg] + (X[leg + 1] - X[leg]) * go + (kit.narrow ? 5.5 : 8.5);
      const right = phase < p - 0.5 ? 0 : 1;
      boss.g.position.set(x, 1.4 + (walking ? Math.abs(Math.sin(go * Math.PI * 5)) * 2 : 0), Z + 3);
      boss.g.rotation.y = walking ? 1.1 * right : -0.35 + Math.sin(t * 0.7) * 0.3;
      boss.blink(t);
      const c = (t % 3) / 3;
      arm.g.rotation.z = c > 0.82 && c < 0.9 ? 0 : 0.55;
      cam.g.position.x = x - 15;
      cam.g.rotation.y = Math.sin(t * 0.5) * 0.12;
      reels.forEach((r) => (r.rotation.z = -t * 2));
      rec.visible = Math.floor(t * 1.5) % 2 === 0;

      ads.forEach((a) => {
        const lift = a.works ? 0.9 + Math.sin(t * 2 + a.p) * 0.35 : 0;
        a.m.position.z = a.at.z + lift;
        (a.m.material as THREE.MeshStandardMaterial).emissive.copy(kit.col(pal[8])).multiplyScalar(a.works ? 0.3 : 0);
      });
      product.rotation.y = t * 0.8;
      spots.forEach((b) => ((b.material as THREE.MeshBasicMaterial).opacity = c > 0.86 && c < 0.9 ? 0.4 : 1));

      const k = (t * 0.22) % 1;
      bits[0].m.scale.x = 4 - 1.4 * smooth(0.1, 0.2, k);
      setGlow(bits[1].m, 0.5, k > 0.35 ? pal[8] : pal[3], kit);
      bits[2].m.position.y = 6 + 5 * (1 - smooth(0.5, 0.62, k));
      bits[2].m.visible = k > 0.48;
      head.position.x = -8 + 16 * k;
      (grade.material as THREE.MeshBasicMaterial).opacity = 0.18 * smooth(0.35, 0.42, k);

      const up = smooth(2.2, 2.9, phase);
      poster.position.set(0, 6.9 - 7 * (1 - up), 0.9);
      poster.scale.y = Math.max(0.01, up);
      sheen.forEach((s, i) => (s.visible = up > 0.9 && Math.floor(t * 4) % 5 !== i));
      bars.forEach((b, i) => {
        const h = 1 + up * (1 + i * 1.1 + Math.sin(t * 1.5 + i) * 0.3);
        b.scale.y = h;
        b.position.y = h / 2;
      });
      back.forEach((m, i) => {
        const f = (t * 0.16 + i / 9) % 1;
        m.visible = phase > 2.6;
        m.position.set(X[3] + (X[0] - X[3]) * f, 14 + Math.sin(Math.PI * f) * 14, Z - 6);
      });
    },
  };
}
