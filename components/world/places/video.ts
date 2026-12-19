import * as THREE from "three";

import { V, between, fade, lamp, ring, rod, seeded, setGlow, smooth, solid, type Place, type PlaceKit } from "../kit";

/**
 * Agentic Video Editor: an editor running as a service above a 3D timeline. An agent
 * sends it commands, each one lands on the timeline (trim, cut, title, colour), then a
 * playhead sweeps the cut and it compresses into one export that shoots away.
 */
export function video(kit: PlaceKit, anchor: THREE.Vector3): Place {
  const { pal } = kit;
  const rnd = seeded(97);
  const A = anchor;
  const Y = 4;
  const RAIL = { v: 0, a: 5, t: -5 };

  for (const z of Object.values(RAIL)) solid(kit, pal[9], [50, 0.3, 2.2], 0.15).position.set(A.x, Y - 1, A.z + z);

  // Video clips on the V rail; the third is the one that gets cut in two.
  const spans: [number, number][] = [
    [-23, -15],
    [-14, -7],
    [-6, 4],
    [5, 13],
    [14, 22],
  ];
  const clips = spans.map(([a, b], i) => ({ m: solid(kit, i % 2 ? pal[3] : pal[4], [b - a, 1.6, 1.8], 0.4), a, b }));
  const cutHalf = solid(kit, pal[4], [1, 1.6, 1.8], 0.4);
  const title = lamp(kit, pal[12], [7, 1.4, 1.6], 1.6);
  // Audio: a waveform of small columns on the A rail.
  const wave = Array.from({ length: 44 }, (_, i) => ({ m: solid(kit, pal[3], [0.7, 1, 1.2], 0.5), x: -22 + i, seed: rnd() * 6.28 }));

  // The service, the agent above it, and the commands travelling between them.
  const SERVER = V(A.x, 24, A.z);
  const AGENT = V(A.x - 16, 34, A.z + 8);
  const server = solid(kit, pal[3], 4, 0.4);
  server.position.copy(SERVER);
  const halo = ring(kit, pal[4], 3.6, 3.9);
  const agent = lamp(kit, pal[8], 1.6, 2.4);
  agent.position.copy(AGENT);
  agent.add(new THREE.PointLight(kit.col(pal[8]), 160, 24, 1.6));
  const link = rod(kit, pal[4], 0.06, 1.2);
  const command = lamp(kit, pal[8], 0.8, 2.6);
  const drop = rod(kit, pal[5], 0.1, 2);
  // The playhead: a thin post standing on the video rail.
  const playhead = lamp(kit, pal[12], [0.3, 7, 0.3], 1.6);
  const exportBlock = lamp(kit, pal[5], [4, 2, 2], 1.8);
  // Commands land in this order, at these points in the story, on these targets.
  const orders = [
    { at: 0.55, x: -15 },
    { at: 0.85, x: -1 },
    { at: 1.15, x: -2 },
    { at: 1.45, x: 9 },
  ];

  return {
    slug: "agentic-video-editor",
    anchor,
    views: [
      { cam: V(-36, 40, 80), look: V(0, 11, 0) },
      { cam: V(34, 36, 56), look: V(0, 15, 0) },
      { cam: V(-22, 30, 50), look: V(0, 8, 0) },
      { cam: V(42, 34, 40), look: V(0, 6, -6) },
    ].map(({ cam, look }) => ({ cam: cam.add(anchor), look: look.add(anchor) })),
    tags: [
      { text: "MCP service", at: () => SERVER.clone().add(V(0, 4, 0)), show: (p) => smooth(-0.4, 0, p) * (1 - smooth(1.8, 2.1, p)) },
      { text: "Agent", at: () => AGENT.clone().add(V(0, 2.5, 0)), show: (p) => smooth(-0.2, 0.2, p) * (1 - smooth(1.8, 2.1, p)) },
      { text: "Trim clip A", at: () => V(A.x - 15, Y + 3, A.z), show: (p) => smooth(0.5, 0.6, p) * (1 - smooth(0.8, 0.9, p)) },
      { text: "Cut at 0:04", at: () => V(A.x - 1, Y + 3, A.z), show: (p) => smooth(0.8, 0.9, p) * (1 - smooth(1.1, 1.2, p)) },
      { text: "Add title", at: () => V(A.x - 2, Y + 3, A.z + RAIL.t), show: (p) => smooth(1.1, 1.2, p) * (1 - smooth(1.4, 1.5, p)) },
      { text: "Grade warm", at: () => V(A.x + 9, Y + 3, A.z), show: (p) => smooth(1.4, 1.5, p) * (1 - smooth(1.7, 1.8, p)) },
      { text: "Export", at: () => exportBlock.position.clone().add(V(0, 2.5, 0)), show: (p) => smooth(2.1, 2.3, p) * (1 - smooth(2.6, 2.8, p)) },
    ],
    update(phase, t) {
      const on = smooth(-0.6, 0, phase);
      setGlow(server, 0.4 + on * 1.4, on > 0.5 ? pal[4] : pal[3], kit);
      server.rotation.y = t * 0.3;
      halo.position.copy(SERVER).add(V(0, -2.6, 0));
      fade(halo, on * (0.5 + 0.3 * Math.sin(t * 2)));
      between(link, AGENT, SERVER);
      (link.material as THREE.MeshBasicMaterial).opacity = on;

      // The current command: agent → service, then service → its target on the timeline.
      let cmd = -1;
      orders.forEach((o, i) => phase >= o.at - 0.25 && phase < o.at + 0.05 && (cmd = i));
      if (cmd >= 0) {
        const o = orders[cmd];
        const f = smooth(o.at - 0.25, o.at - 0.1, phase);
        const g = smooth(o.at - 0.1, o.at, phase);
        command.visible = true;
        command.position.copy(AGENT).lerp(SERVER, f);
        const hit = V(A.x + o.x, Y + 1, A.z + (cmd === 2 ? RAIL.t : RAIL.v));
        if (g > 0) {
          command.position.copy(SERVER).lerp(hit, g);
          between(drop, SERVER, command.position);
        } else drop.visible = false;
      } else {
        command.visible = false;
        drop.visible = false;
      }

      // The edits, each applied once its command has landed.
      const trim = smooth(0.5, 0.6, phase);
      const cut = smooth(0.8, 0.9, phase);
      const titled = smooth(1.1, 1.2, phase);
      const graded = smooth(1.4, 1.5, phase);
      const sweep = smooth(1.8, 2.3, phase);
      const squash = smooth(2.25, 2.55, phase);
      const shoot = smooth(2.5, 2.9, phase);
      clips.forEach((c, i) => {
        let a = c.a;
        let b = c.b;
        if (i === 0) b -= 3 * trim;
        if (i === 2) b = THREE.MathUtils.lerp(b, -1.6, cut);
        // Compress toward the middle for export.
        a = THREE.MathUtils.lerp(a, -2, squash);
        b = THREE.MathUtils.lerp(b, 2, squash);
        c.m.scale.set(Math.max(0.1, b - a), 1.6, 1.8);
        c.m.position.set(A.x + (a + b) / 2, Y, A.z + RAIL.v);
        c.m.visible = shoot < 0.05;
        if (i === 3) setGlow(c.m, 0.4 + graded * 0.8, graded > 0.5 ? pal[8] : pal[3], kit);
      });
      // The second half of the cut clip, pulled apart a little.
      const ha = THREE.MathUtils.lerp(4, -0.6 + 1.2, cut);
      cutHalf.visible = cut > 0.02 && shoot < 0.05;
      const h0 = THREE.MathUtils.lerp(ha, -2, squash);
      const h1 = THREE.MathUtils.lerp(4, 2, squash);
      cutHalf.scale.set(Math.max(0.1, h1 - h0), 1.6, 1.8);
      cutHalf.position.set(A.x + (h0 + h1) / 2, Y, A.z + RAIL.v);
      title.visible = titled > 0.02 && shoot < 0.05;
      title.scale.set(7 * titled, 1.4, 1.6);
      title.position.set(A.x - 2, Y, A.z + RAIL.t);
      wave.forEach((w) => {
        const h = 0.4 + Math.abs(Math.sin(t * 3 + w.seed) * Math.sin(w.x * 0.4)) * 3.2;
        w.m.scale.set(0.7, h * (1 - squash), 1.2);
        w.m.position.set(A.x + w.x, Y - 1 + h / 2, A.z + RAIL.a);
        w.m.visible = squash < 0.98;
      });
      playhead.visible = sweep > 0.01 && sweep < 0.99;
      playhead.position.set(A.x - 24 + sweep * 48, Y + 3, A.z + RAIL.v);
      exportBlock.visible = squash > 0.9;
      exportBlock.position.set(A.x, Y + shoot * 6, A.z - shoot * 70);
      (exportBlock.material as THREE.MeshBasicMaterial).opacity = 1 - smooth(0.8, 1, shoot);
    },
  };
}
