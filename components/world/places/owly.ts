import * as THREE from "three";

import { V, between, lamp, pixelTexture, rod, seeded, smooth, solid, type Place, type PlaceKit } from "../kit";

/**
 * Owly: a cloud of ads turns slowly; the few that work glow and pull together into a
 * brief. The brief opens into storyboard frames, the AI editor trims, grades and adds
 * B-roll, then the finished ads launch into the sky and what they learn rains back
 * into the cloud for the next campaign.
 */
export function owly(kit: PlaceKit, anchor: THREE.Vector3): Place {
  const { pal, scene } = kit;
  const rnd = seeded(53);
  const A = anchor;
  const CLOUD = V(A.x, 18, A.z);

  // Ideation: ads on a slowly turning shell; a handful of them work.
  const N = kit.narrow ? 32 : 46;
  const ads = Array.from({ length: N }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963; // golden angle, so they spread evenly
    const working = i % 8 === 3;
    const m = working ? lamp(kit, pal[8], [2.2, 3, 0.2], 1.7) : solid(kit, rnd() > 0.5 ? pal[10] : pal[3], [2.2, 3, 0.2], 0.2);
    return { m, dir: V(Math.cos(a) * r, y, Math.sin(a) * r), working };
  });
  const brief = lamp(kit, pal[8], [5, 6.5, 0.4], 1.5);

  // Creation: four storyboard frames, each a small pixel picture.
  const sky = (c: CanvasRenderingContext2D, w: number, h: number, top: string, bottom: string, sun: string) => {
    c.fillStyle = top;
    c.fillRect(0, 0, w, h);
    c.fillStyle = bottom;
    c.fillRect(0, Math.round(h * 0.62), w, h);
    c.fillStyle = sun;
    c.fillRect(Math.round(w * 0.58), Math.round(h * 0.3), 7, 7);
  };
  const pictures = [
    pixelTexture(24, 32, (c, w, h) => sky(c, w, h, pal[6], pal[2], pal[8])),
    pixelTexture(24, 32, (c, w, h) => {
      sky(c, w, h, pal[2], pal[9], pal[5]);
      c.fillStyle = pal[4];
      c.fillRect(8, 12, 8, 12); // the product
    }),
    pixelTexture(24, 32, (c, w, h) => {
      sky(c, w, h, pal[9], pal[10], pal[12]);
      c.fillStyle = pal[12];
      c.fillRect(10, 9, 4, 4);
      c.fillRect(9, 13, 6, 9); // a person
    }),
    pixelTexture(24, 32, (c, w, h) => {
      c.fillStyle = pal[2];
      c.fillRect(0, 0, w, h);
      c.fillStyle = pal[12];
      for (let i = 0; i < 4; i++) c.fillRect(4, 8 + i * 5, i === 3 ? 9 : 16, 2); // the line
      c.fillStyle = pal[8];
      c.fillRect(4, 27, 10, 3);
    }),
  ];
  const frameGeo = new THREE.PlaneGeometry(1, 1);
  // On dark themes this keeps the pictures' whites under the bloom threshold; paper has no bloom to avoid.
  const DIM = kit.light ? 1 : 0.7;
  const frames = pictures.map((map, i) => {
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, color: new THREE.Color(DIM, DIM, DIM) });
    const m = new THREE.Mesh(frameGeo, mat);
    m.scale.set(6, 8, 1);
    scene.add(m);
    const border = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)), new THREE.LineBasicMaterial({ color: kit.hot(pal[12], 1.1), transparent: true }));
    m.add(border);
    return { m, mat, home: V(A.x - 12 + i * 8, 17, A.z) };
  });
  // The B-roll the editor slips in, and the motion graphics it adds.
  const broll = new THREE.Mesh(frameGeo, new THREE.MeshBasicMaterial({ map: pictures[0], transparent: true, side: THREE.DoubleSide, color: kit.col(pal[5]) }));
  scene.add(broll);
  const sparks = Array.from({ length: 6 }, () => lamp(kit, pal[5], 0.5, 2));
  const streaks = frames.map(() => rod(kit, pal[8], 0.1));
  const rain = Array.from({ length: 24 }, () => ({ m: lamp(kit, pal[5], 0.35, 1.8), x: (rnd() - 0.5) * 24, z: (rnd() - 0.5) * 10, d: rnd() }));
  const warmTint = kit.col(pal[8]);

  return {
    slug: "owly",
    anchor,
    views: [
      { cam: V(30, 36, 74), look: V(0, 17, 0) },
      { cam: V(26, 22, 34), look: V(0, 18, 0) },
      { cam: V(0, 18, 40), look: V(0, 17, 0) },
      { cam: V(-24, 20, 30), look: V(0, 17, 0) },
      { cam: V(-22, 46, -44), look: V(0, 32, 0) },
    ].map(({ cam, look }) => ({ cam: cam.add(anchor), look: look.add(anchor) })),
    tags: [
      { text: "Ads that work", at: () => CLOUD.clone().add(V(0, 15, 0)), show: (p) => smooth(-0.5, -0.1, p) * (1 - smooth(0.4, 0.7, p)) },
      { text: "Storyboards", at: () => V(A.x, 23, A.z), show: (p) => smooth(0.8, 1.1, p) * (1 - smooth(1.6, 1.9, p)) },
      { text: "Trim · grade · B-roll", at: () => V(A.x, 23, A.z), show: (p) => smooth(1.7, 2, p) * (1 - smooth(2.6, 2.9, p)) },
      { text: "Published", at: () => V(A.x, 40, A.z), show: (p) => smooth(2.7, 3, p) },
    ],
    update(phase, t) {
      // Ideation (0) → brief forms (0.3–0.9).
      const pull = smooth(0.15, 0.55, phase);
      const cloudOut = smooth(0.35, 0.7, phase) * (1 - smooth(3.1, 3.6, phase)); // returns at the end
      const spin = t * 0.15;
      ads.forEach((ad, i) => {
        const r = 12 * (1 - 0.65 * cloudOut);
        const c = Math.cos(spin);
        const s = Math.sin(spin);
        const d = V(ad.dir.x * c - ad.dir.z * s, ad.dir.y, ad.dir.x * s + ad.dir.z * c);
        const p = CLOUD.clone().addScaledVector(d, r);
        if (ad.working) p.lerp(CLOUD, pull);
        ad.m.position.copy(p);
        ad.m.lookAt(CLOUD.x + d.x * 40, CLOUD.y + d.y * 40, CLOUD.z + d.z * 40);
        const shown = ad.working ? 1 - smooth(0.5, 0.65, phase) : 1 - cloudOut;
        ad.m.visible = shown > 0.02;
        ad.m.scale.set(2.2 * shown, 3 * shown, 0.2);
        if (ad.working) (ad.m.material as THREE.MeshBasicMaterial).opacity = 0.7 + 0.3 * Math.sin(t * 3 + i);
      });
      const briefOn = smooth(0.5, 0.65, phase) * (1 - smooth(0.7, 0.85, phase));
      brief.visible = briefOn > 0.01;
      brief.position.copy(CLOUD);
      brief.scale.set(5 * briefOn, 6.5 * briefOn, 0.4);

      // Creation (1): the frames open out from the brief.
      const open = smooth(0.7, 0.95, phase);
      // Editor (2): trim frame 1, grade frame 2, B-roll slides in, sparks orbit frame 4.
      const edit = smooth(1.6, 2.2, phase);
      // Publish (3): launch upward.
      const launch = smooth(2.6, 3.2, phase);
      frames.forEach((f, i) => {
        const spread = edit * (i < 2 ? -2.5 : 2.5); // make room for the B-roll in the middle
        const home = f.home.clone().add(V(spread, 0, 0));
        const p = CLOUD.clone().lerp(home, open);
        p.y += launch * (20 + i * 4) + Math.sin(t * 0.8 + i) * 0.3;
        f.m.position.copy(p);
        f.m.visible = open > 0.01;
        const w = 6 * (i === 0 ? 1 - 0.38 * edit : 1);
        f.m.scale.set(w * open, 8 * open, 1);
        f.mat.color.setRGB(DIM, DIM, DIM).lerp(warmTint, i === 1 ? 0.6 * edit : 0);
        f.mat.opacity = 1 - smooth(3.2, 3.6, phase);
        if (launch > 0.02) between(streaks[i], p.clone().add(V(0, -4 - launch * 10, 0)), p.clone().add(V(0, -4, 0)));
        else streaks[i].visible = false;
      });
      const b = smooth(1.75, 2.15, phase) * (1 - launch);
      broll.visible = b > 0.01;
      broll.position.set(A.x, 17 + Math.sin(t) * 0.3, A.z + 1.5);
      broll.scale.set(5 * b, 6.5 * b, 1);
      sparks.forEach((s, i) => {
        const a = t * 1.6 + (i / sparks.length) * Math.PI * 2;
        const f = frames[3].m.position;
        s.position.set(f.x + Math.cos(a) * 5, f.y + Math.sin(a * 1.3) * 3, f.z + Math.sin(a) * 2);
        s.visible = edit > 0.3 && launch < 0.9;
      });
      // Learn: lights rain back down into the cloud as it returns.
      const learn = smooth(3.0, 3.6, phase);
      rain.forEach((r) => {
        const y = 40 - ((t * 0.25 + r.d) % 1) * 24;
        r.m.position.set(A.x + r.x, y, A.z + r.z);
        r.m.visible = learn > 0.05;
      });
    },
  };
}
