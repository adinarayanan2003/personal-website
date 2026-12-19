import * as THREE from "three";

import { V, between, fade, lamp, ring, rod, seeded, setGlow, smooth, solid, type Place, type PlaceKit } from "../kit";

/**
 * SubcompIQ: past bugs, components and sub-components on three levels, joined into a
 * graph. A new bug falls in, hops through similar past bugs to a component, and lands on
 * the sub-component most likely to own it.
 */
export function subcompiq(kit: PlaceKit, anchor: THREE.Vector3): Place {
  const { pal, scene } = kit;
  const rnd = seeded(7);
  const LEVEL = { bugs: 14, comps: 22, subs: 30 };

  type Node = { base: THREE.Vector3; pos: THREE.Vector3; mesh: THREE.Mesh; hex: string; phase: number };
  const level = (y: number, n: number, radius: number, size: number, hex: string) =>
    Array.from({ length: n }, (_, i): Node => {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.6;
      const r = radius * (0.35 + 0.65 * Math.sqrt(rnd()));
      const base = V(anchor.x + Math.cos(a) * r, y + (rnd() - 0.5) * 2.5, anchor.z + Math.sin(a) * r);
      const mesh = solid(kit, hex, size);
      return { base, pos: base.clone(), mesh, hex, phase: rnd() * 6.28 };
    });
  const bugs = level(LEVEL.bugs, kit.narrow ? 14 : 20, 15, 1.1, pal[10]);
  const comps = level(LEVEL.comps, 7, 9, 2, pal[3]);
  const subs = level(LEVEL.subs, 12, 12, 1.4, pal[3]);
  const nodes = [...bugs, ...comps, ...subs];

  const nearest = (from: Node, among: Node[], k: number) =>
    [...among].sort((p, q) => p.base.distanceTo(from.base) - q.base.distanceTo(from.base)).slice(0, k);
  const edges: [Node, Node][] = [];
  bugs.forEach((b) => nearest(b, comps, rnd() > 0.6 ? 2 : 1).forEach((c) => edges.push([b, c])));
  bugs.forEach((b) => nearest(b, bugs, 2).slice(1).forEach((o) => edges.push([b, o])));
  comps.forEach((c) => nearest(c, subs, 2).forEach((s) => edges.push([c, s])));
  const edgePos = new Float32Array(edges.length * 6);
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute("position", new THREE.BufferAttribute(edgePos, 3));
  scene.add(new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: kit.col(pal[4]), transparent: true, opacity: 0.45 })));

  // The route: in from the sky, a similar past bug, its component, then the sub-component.
  const entryNear = V(anchor.x + 8, 14, anchor.z + 6);
  const entry = bugs.reduce((p, q) => (p.base.distanceTo(entryNear) < q.base.distanceTo(entryNear) ? p : q));
  const similar = nearest(entry, bugs, 3)[2];
  const comp = nearest(similar, comps, 1)[0];
  const target = nearest(comp, subs, 1)[0];
  const route = [entry, similar, comp, target];
  const sky = V(entry.base.x + 6, 52, entry.base.z + 10);
  // When (in story phase) the bug sets off and arrives on each leg.
  const legs: [number, number][] = [
    [-0.7, 0.15],
    [0.25, 0.7],
    [0.75, 1.25],
    [1.3, 1.85],
  ];

  const bug = lamp(kit, pal[8], 1.3, 2.4);
  bug.add(new THREE.PointLight(kit.col(pal[8]), 260, 26, 1.6));
  const trail = legs.map(() => rod(kit, pal[8], 0.07));
  const pulse = ring(kit, pal[5]);
  const packets = Array.from({ length: kit.narrow ? 12 : 22 }, (_, i) => ({
    m: lamp(kit, i % 3 ? pal[4] : pal[12], 0.38, 1.6),
    edge: Math.floor(rnd() * edges.length),
    t: rnd(),
    speed: 0.25 + rnd() * 0.35,
  }));

  return {
    slug: "subcompiq",
    anchor,
    views: [
      { cam: V(34, 34, 72), look: V(0, 18, 0) },
      { cam: V(48, 28, 40), look: V(0, 19, 0) },
      { cam: V(-46, 32, 22), look: V(0, 21, 0) },
      { cam: V(-30, 52, -56), look: V(0, 22, 0) },
    ].map(({ cam, look }) => ({ cam: cam.add(anchor), look: look.add(anchor) })),
    tags: [
      { text: "Past bugs", at: () => V(anchor.x - 16, LEVEL.bugs, anchor.z + 10), show: (p) => smooth(0.3, 0.6, p) * (1 - smooth(1.3, 1.6, p)) },
      { text: "Components", at: () => V(anchor.x - 10, LEVEL.comps, anchor.z + 6), show: (p) => smooth(0.3, 0.6, p) * (1 - smooth(1.3, 1.6, p)) },
      { text: "Sub-components", at: () => V(anchor.x - 13, LEVEL.subs, anchor.z + 4), show: (p) => smooth(0.3, 0.6, p) * (1 - smooth(1.6, 1.9, p)) },
      { text: "New bug", at: () => bug.position.clone().add(V(0, 2.2, 0)), show: (p) => smooth(-0.6, -0.3, p) * (1 - smooth(2.2, 2.5, p)) },
    ],
    update(phase, t, dt) {
      for (const n of nodes) {
        n.pos.set(n.base.x, n.base.y + Math.sin(t * 0.7 + n.phase) * 0.35, n.base.z);
        n.mesh.position.copy(n.pos);
      }
      edges.forEach(([a, b], i) => edgePos.set([a.pos.x, a.pos.y, a.pos.z, b.pos.x, b.pos.y, b.pos.z], i * 6));
      edgeGeo.attributes.position.needsUpdate = true;

      const stops = [sky, ...route.map((n) => n.pos)];
      let at = stops[0];
      legs.forEach(([a, b], i) => {
        const f = smooth(a, b, phase);
        const end = stops[i].clone().lerp(stops[i + 1], f);
        if (phase >= a) at = end;
        if (f <= 0) trail[i].visible = false;
        else if (i === 0) {
          // Falling in: a short streak behind the bug, gone once it lands.
          const back = end.clone().add(stops[0].clone().sub(end).setLength(Math.min(7, end.distanceTo(stops[0]))));
          between(trail[0], back, end);
          trail[0].visible = f < 1;
        } else between(trail[i], stops[i], end);
      });
      bug.position.copy(at);
      bug.rotation.set(t * 0.8, t * 1.1, 0);
      bug.visible = phase > -0.75;

      route.forEach((n, i) => {
        const reached = phase >= legs[i][1] - 0.02;
        const last = i === route.length - 1;
        setGlow(n.mesh, reached ? (last ? 2.6 : 1.5) : 0.28, reached ? (last ? pal[5] : pal[4]) : n.hex, kit);
      });
      const landed = smooth(1.8, 2, phase);
      pulse.position.set(target.pos.x, target.pos.y - 0.9, target.pos.z);
      const k = (t * 0.6) % 1;
      pulse.scale.setScalar(1 + k * 2.4);
      fade(pulse, landed * (1 - k));
      target.mesh.scale.setScalar(1.4 + landed * 0.9);

      for (const p of packets) {
        p.t += dt * p.speed;
        if (p.t >= 1) {
          p.t = 0;
          p.edge = Math.floor(rnd() * edges.length);
        }
        const [a, b] = edges[p.edge];
        p.m.position.copy(a.pos).lerp(b.pos, p.t);
      }
    },
  };
}
