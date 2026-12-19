import * as THREE from "three";

import { V, between, lamp, rod, seeded, setGlow, smooth, solid, type Place, type PlaceKit } from "../kit";

/**
 * DIAG AI: a river of log lines flows through a scanner gate (layer 1). Errors are lifted
 * out of the stream into a collector while the noise sinks away, then layer 2 sends them
 * on to the components they belong to, which rise as they fill.
 */
export function diag(kit: PlaceKit, anchor: THREE.Vector3): Place {
  const { pal, scene } = kit;
  const rnd = seeded(31);
  const A = anchor;
  const START = -40;
  const GATE = 0;
  const END = 16;
  const LANE_Y = 7;
  const lanes = [-6, -3, 0, 3, 6];
  const COLLECT = V(A.x + 9, 22, A.z);

  // Log lines: thin slabs, mostly grey, some of them errors.
  const N = kit.narrow ? 46 : 72;
  const lines = Array.from({ length: N }, () => ({
    lane: lanes[Math.floor(rnd() * lanes.length)],
    u: rnd(),
    len: 1.5 + rnd() * 4,
    error: rnd() < 0.18,
    wobble: rnd() * 6.28,
  }));
  const slabs = new THREE.InstancedMesh(kit.cube, new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.1 }), N);
  slabs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const grey = [kit.col(pal[10]), kit.col(pal[11])];
  const warm = kit.hot(pal[8], 1.3);
  lines.forEach((l, i) => slabs.setColorAt(i, l.error ? warm : grey[i % 2]));
  slabs.frustumCulled = false;
  scene.add(slabs);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();

  // Layer 1: a gate frame standing across the river.
  const gateParts = [
    solid(kit, pal[3], [0.6, 14, 0.6]),
    solid(kit, pal[3], [0.6, 14, 0.6]),
    solid(kit, pal[3], [0.6, 0.6, 17]),
  ];
  gateParts[0].position.set(A.x + GATE, 7, A.z - 8.5);
  gateParts[1].position.set(A.x + GATE, 7, A.z + 8.5);
  gateParts[2].position.set(A.x + GATE, 14, A.z);
  const scan = lamp(kit, pal[5], [0.15, 13.4, 16.4], 1.4);
  scan.position.set(A.x + GATE, 7, A.z);

  // The collector the errors rise into: a wire box that fills with error cubes.
  const wire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(7, 7, 7)),
    new THREE.LineBasicMaterial({ color: kit.hot(pal[8], 1.2), transparent: true }),
  );
  wire.position.copy(COLLECT);
  scene.add(wire);
  const caught = Array.from({ length: 12 }, (_, i) => {
    const m = lamp(kit, pal[8], 1.3, 1.8);
    m.position.set(COLLECT.x - 2 + (i % 3) * 2, COLLECT.y - 2.6 + Math.floor(i / 9) * 2, COLLECT.z - 2 + (Math.floor(i / 3) % 3) * 2);
    m.visible = false;
    return m;
  });

  // Layer 2: three components that rise as their errors arrive.
  const towers = [
    { at: V(A.x + 28, 0, A.z - 12), h: 12 },
    { at: V(A.x + 33, 0, A.z), h: 7 },
    { at: V(A.x + 28, 0, A.z + 12), h: 4 },
  ].map(({ at, h }) => ({ m: solid(kit, pal[3], [4, 1, 4]), at, h, beam: rod(kit, pal[5], 0.09) }));

  return {
    slug: "diag-ai",
    anchor,
    views: [
      { cam: V(-30, 44, 82), look: V(-4, 10, 0) },
      { cam: V(-58, 26, 46), look: V(-10, 8, 0) },
      { cam: V(-6, 36, 58), look: V(5, 14, 0) },
      { cam: V(64, 40, 44), look: V(20, 11, -2) },
    ].map(({ cam, look }) => ({ cam: cam.add(anchor), look: look.add(anchor) })),
    tags: [
      { text: "Logs", at: () => V(A.x - 30, 12, A.z - 8), show: (p) => smooth(-0.5, -0.1, p) * (1 - smooth(0.9, 1.2, p)) },
      { text: "Layer 1", at: () => V(A.x + GATE, 16.5, A.z), show: (p) => smooth(-0.3, 0.1, p) * (1 - smooth(1.6, 1.9, p)) },
      { text: "Errors", at: () => COLLECT.clone().add(V(0, 5, 0)), show: (p) => smooth(0.6, 0.9, p) * (1 - smooth(2.2, 2.5, p)) },
      { text: "Layer 2", at: () => V(A.x + 31, 16, A.z), show: (p) => smooth(1.5, 1.8, p) },
    ],
    update(phase, t, dt) {
      const sorting = smooth(0.3, 0.8, phase); // errors lift out, noise sinks
      const gateOn = smooth(-0.6, 0, phase);
      gateParts.forEach((g) => setGlow(g, 0.3 + gateOn * 1.4, gateOn > 0.5 ? pal[4] : pal[3], kit));
      (scan.material as THREE.MeshBasicMaterial).opacity = 0.06 + gateOn * (0.12 + 0.08 * Math.sin(t * 6));

      lines.forEach((l, i) => {
        l.u = (l.u + dt * 0.055) % 1;
        const x = START + l.u * (END - START);
        let y = LANE_Y + Math.sin(t * 1.2 + l.wobble) * 0.15;
        let z = l.lane;
        let k = 1;
        let px = x;
        if (x > GATE && sorting > 0) {
          const past = smooth(GATE, GATE + 10, x);
          if (l.error) {
            // Arc up into the collector, then vanish into it.
            px = THREE.MathUtils.lerp(x, COLLECT.x - A.x, past * sorting);
            y = THREE.MathUtils.lerp(y, COLLECT.y, past * sorting);
            z = THREE.MathUtils.lerp(z, 0, past * sorting);
            k = 1 - smooth(0.8, 1, past) * sorting;
          } else {
            y -= past * 6 * sorting;
            k = 1 - past * sorting;
          }
        }
        p3.set(A.x + px, y, A.z + z);
        s3.set(l.len * k, 0.35 * k, 1 * k);
        m4.compose(p3, q, s3);
        slabs.setMatrixAt(i, m4);
      });
      slabs.instanceMatrix.needsUpdate = true;

      const filled = Math.round(smooth(0.4, 1.3, phase) * caught.length);
      caught.forEach((c, i) => {
        c.visible = i < filled;
        c.rotation.y = t * 0.4;
      });
      (wire.material as THREE.LineBasicMaterial).opacity = smooth(0.2, 0.6, phase);

      const route = smooth(1.2, 1.9, phase);
      towers.forEach((tw, i) => {
        const grow = smooth(1.3 + i * 0.12, 1.9 + i * 0.12, phase);
        const h = 1 + grow * tw.h;
        tw.m.scale.set(4, h, 4);
        tw.m.position.set(tw.at.x, h / 2, tw.at.z);
        setGlow(tw.m, 0.3 + grow * 0.9, grow > 0.5 ? pal[4] : pal[3], kit);
        const top = V(tw.at.x, h + 0.5, tw.at.z);
        if (route > 0) between(tw.beam, COLLECT, COLLECT.clone().lerp(top, route));
        else tw.beam.visible = false;
      });
    },
  };
}
