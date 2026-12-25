import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

import { pulse } from "@/lib/dj";
import { createValueNoise } from "@/lib/pixel";
import { PALETTE } from "@/lib/theme";

import { V, clamp01, smooth, type Place, type PlaceKit } from "./kit";
import { about } from "./places/about";
import { contact } from "./places/contact";
import { timeline } from "./places/timeline";
import { oracle } from "./places/oracle";
import { owly } from "./places/owly";
import { systems } from "./places/systems";
import { video } from "./places/video";
import { STEP_SECONDS, type Beat } from "./timeline";

/** Playing by itself: seconds to arrive, the part of each step spent holding still, and the hold at the end. */
const ARRIVE = 1.4;
const HOLD = 0.22;
const END_HOLD = 2.4;
/** After stepping by hand, how long without input before it plays on by itself. */
const IDLE_MS = 7000;

/**
 * The homepage world: one scene the camera flies through as the page scrolls. It opens
 * over a voxel landscape, then visits the work, the timeline, the about page and the
 * mailbox at the end, each built as a place one screen apart. Parked at a place, its story
 * plays by itself on a loop, or follows the visitor stepping through it (step(), seek()).
 *
 * Client only, and loaded with import() so three.js stays out of the first paint.
 */

/** Where each place stands. The route winds away from the camera, one place about every 140 units. */
const PLACES: { slug: string; build: (kit: PlaceKit, at: THREE.Vector3) => Place; at: THREE.Vector3 }[] = [
  { slug: "owly", build: owly, at: V(38, 0, -50) },
  { slug: "agentic-video-editor", build: video, at: V(-14, 0, -195) },
  { slug: "oracle", build: oracle, at: V(30, 0, -340) },
  { slug: "systems", build: systems, at: V(-10, 0, -485) },
  { slug: "eras", build: timeline, at: V(0, 0, -625) },
  { slug: "about", build: about, at: V(40, 0, -915) },
  { slug: "contact", build: contact, at: V(0, 0, -1050) },
];

export type WorldOptions = {
  /** Holds the canvas; sized to the viewport. */
  mount: HTMLElement;
  /** The tall element whose scroll drives the flight. */
  track: HTMLElement;
  /** The flight, from timeline.ts; the page renders one text panel per beat from the same list. */
  beats: Beat[];
  /** Overlay panels, one per beat, in beat order. */
  panels: () => (HTMLElement | null)[];
  /** Where pinned labels go. */
  tagLayer: HTMLElement;
  onFail: () => void;
};

/** What the page can ask of the world. */
export type WorldHandle = {
  dispose: () => void;
  /**
   * Step the story of the project the camera is parked at. Returns "next" or "prev" when
   * that would go past either end, so the page can scroll on to the neighbouring project,
   * and "none" when the camera isn't parked at a project.
   */
  step: (dir: 1 | -1) => "ok" | "next" | "prev" | "none";
  /** Go straight to one step of the story on screen. */
  seek: (step: number) => void;
};

/** Move a story toward `to` like a critically damped spring: it eases away as well as in, and never overshoots. */
function glide(st: { s: number; v: number }, to: number, seconds: number, dt: number) {
  const w = 2 / seconds;
  const decay = Math.exp(-w * dt);
  const gap = st.s - to;
  const push = (st.v + w * gap) * dt;
  st.s = to + (gap + push) * decay;
  st.v = (st.v - w * push) * decay;
}

export function createWorld(o: WorldOptions): WorldHandle {
  const none: WorldHandle = { dispose: () => {}, step: () => "none", seek: () => {} };
  // Check first: three.js logs an error of its own when it can't get a context.
  const probe = document.createElement("canvas");
  if (!probe.getContext("webgl2") && !probe.getContext("webgl")) {
    o.onFail();
    return none;
  }
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    o.onFail();
    return none;
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = window.innerWidth < 768;
  const pal = PALETTE.scene;
  const col = (hex: string) => new THREE.Color(hex);
  const hot = (hex: string, k: number) => col(hex).multiplyScalar(k);
  const BG = col(PALETTE.bg);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrow ? 1.5 : 1.75));
  renderer.setClearColor(BG, 1);
  Object.assign(renderer.domElement.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block", opacity: "0" });
  o.mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = BG;
  scene.fog = new THREE.FogExp2(BG, 0.0095);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 700);
  scene.add(new THREE.HemisphereLight(col(pal[12]), col(pal[2]), 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-40, 80, 30);
  scene.add(sun);

  const cube = new THREE.BoxGeometry(1, 1, 1);
  const kit: PlaceKit = { scene, pal, col, hot, cube, narrow };
  // Each place builds into its own group, so the ones out of sight can be switched off.
  const groups = PLACES.map(() => new THREE.Group());
  const places = PLACES.map((p, i) => {
    scene.add(groups[i]);
    return p.build({ ...kit, scene: groups[i] as unknown as THREE.Scene }, p.at.clone());
  });
  // Put every moving part where it belongs once, or far places leave theirs at the origin until the camera is near.
  places.forEach((p) => p.update(-1, 0, 0));
  // A pool of light under each place, so the ground beneath it glows.
  // Only the nearest few places are ever in view, so a handful of lights moves along with the camera.
  const pools = Array.from({ length: 4 }, () => {
    const l = new THREE.PointLight(col(pal[4]), 480, 120, 1.5);
    scene.add(l);
    return l;
  });
  const lit = places.flatMap((p) => [p.anchor, ...(p.clear ?? []).filter((_, i) => i % 3 === 2)]);

  // ── Landscape: a window of voxel columns that follows the camera, so it never ends ──
  const NX = narrow ? 80 : 112;
  const NZ = narrow ? 80 : 112;
  const CELL = 2.2;
  const count = NX * NZ;
  const box = new THREE.BoxGeometry(CELL * 0.9, 1, CELL * 0.9);
  box.translate(0, 0.5, 0);
  const terrain = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: 0xffffff }), count);
  terrain.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  terrain.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  terrain.instanceColor.setUsage(THREE.DynamicDrawUsage);
  terrain.frustumCulled = false;
  {
    const m = terrain.instanceMatrix.array as Float32Array;
    for (let i = 0; i < count; i++) m.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], i * 16);
  }
  scene.add(terrain);
  const ramp = [pal[9], pal[2], pal[3], pal[4]].map(col);
  const noiseA = createValueNoise(11);
  const noiseB = createValueNoise(29);
  const tint = new THREE.Color();
  const allAnchors = places.flatMap((p) => [p.anchor, ...(p.clear ?? [])]);

  // Where the camera stops: the ground stays low there too, so a hill never blocks a shot.
  const eyes = places.flatMap((p) => p.views.map((v) => v.cam));

  const buildTerrain = (t: number, cx: number, cz: number) => {
    const m = terrain.instanceMatrix.array as Float32Array;
    const c = terrain.instanceColor!.array as Float32Array;
    // Snap the window to the grid so columns stay put as it moves.
    const x0 = Math.round(cx / CELL - NX / 2) * CELL + CELL / 2;
    const z0 = Math.round(cz / CELL - NZ / 2) * CELL + CELL / 2;
    const nearby = eyes.filter((a) => Math.abs(a.z - cz) < (NZ * CELL) / 2 + 30);
    const anchors = allAnchors.filter((a) => Math.abs(a.z - cz) < (NZ * CELL) / 2 + 60);
    for (let iz = 0; iz < NZ; iz++) {
      const z = z0 + iz * CELL;
      for (let ix = 0; ix < NX; ix++) {
        const x = x0 + ix * CELL;
        const i = iz * NX + ix;
        const big = noiseA(x * 0.03 + t * 0.015, z * 0.03);
        const fine = noiseB(x * 0.1, z * 0.1 - t * 0.06);
        let d = Infinity;
        for (const a of anchors) d = Math.min(d, Math.hypot(x - a.x, z - a.z));
        const basin = smooth(30, 56, d); // flat, glowing floor under each place, hills between them
        let e = Infinity;
        for (const a of nearby) e = Math.min(e, Math.hypot(x - a.x, z - a.z));
        let h = (Math.pow(big, 1.9) * 21 + fine * 3.5) * basin * (0.12 + 0.88 * smooth(14, 34, e)) + 0.3;
        h = Math.round(h * 2) / 2;
        const o = i * 16;
        m[o + 5] = h;
        m[o + 12] = x;
        m[o + 14] = z;
        const k = Math.min(1, h / 14 + (1 - basin) * 0.35);
        const seg = Math.min(2, Math.floor(k * 3));
        tint.copy(ramp[seg]).lerp(ramp[seg + 1], k * 3 - seg);
        c[i * 3] = tint.r;
        c[i * 3 + 1] = tint.g;
        c[i * 3 + 2] = tint.b;
      }
    }
    terrain.instanceMatrix.needsUpdate = true;
    terrain.instanceColor!.needsUpdate = true;
  };

  // Dust that drifts around the camera, for depth as it moves.
  const dustN = narrow ? 500 : 1100;
  const DUST = { w: 240, h: 80, d: 240 };
  const dustBase = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) dustBase.set([Math.random() * DUST.w, 3 + Math.random() * DUST.h, Math.random() * DUST.d], i * 3);
  const dustPos = new Float32Array(dustN * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: col(pal[11]), size: 0.32, transparent: true, opacity: 0.55 })));
  const wrap = (v: number, size: number, centre: number) => centre - size / 2 + ((((v - centre + size / 2) % size) + size) % size);

  // ── The route ──────────────────────────────────────────────────────────────
  // Scrolling moves between beats. At a project, its story moves the camera through that
  // place's own shots: the arrival, then one per step.
  const beats = o.beats;
  type Story = {
    place: Place;
    beat: number;
    steps: number;
    /** Where the story is: -1 at the arrival shot, 0 at the first step, and so on. */
    s: number;
    /** How fast it is moving, for glide(). */
    v: number;
    /** Clock for playing by itself, in steps. */
    clock: number;
    /** Playing forward, or winding back to the start to play again. */
    rewinding: boolean;
    /** Seconds held on the last step before winding back. */
    held: number;
    /** Set when the visitor steps by hand; the story follows it, then plays on by itself after a pause. */
    target: number | null;
    touchedAt: number;
    cams: THREE.CatmullRomCurve3;
    looks: THREE.CatmullRomCurve3;
    captions: HTMLElement[] | null;
    dots: HTMLElement[] | null;
  };
  const stories: Story[] = [];
  beats.forEach((bt, i) => {
    if (bt.kind !== "place") return;
    const place = places.find((x) => x.slug === bt.slug);
    if (!place) return;
    stories.push({
      place,
      beat: i,
      steps: bt.steps,
      s: reduce && bt.steps === 1 ? 0 : -1,
      v: 0,
      clock: -1,
      rewinding: false,
      held: 0,
      target: null,
      touchedAt: 0,
      cams: new THREE.CatmullRomCurve3(place.views.map((v) => v.cam), false, "centripetal"),
      looks: new THREE.CatmullRomCurve3(place.views.map((v) => v.look), false, "centripetal"),
      captions: null,
      dots: null,
    });
  });
  const storyAt = (i: number) => stories.find((st) => st.beat === i);
  const HERO = { cam: V(6, 40, 118), look: V(narrow ? 0 : -24, 18, -60) };
  /** The camera for a beat, given where its story is. */
  const pose = (i: number, cam: THREE.Vector3, look: THREE.Vector3) => {
    const bt = beats[i];
    const st = storyAt(i);
    if (bt.kind === "hero" || !st) {
      cam.copy(HERO.cam);
      look.copy(HERO.look);
      return;
    }
    // A step without a shot of its own (the copy grew a step) holds the last one.
    const u = clamp01((st.s + 1) / Math.max(1, st.place.views.length - 1));
    st.cams.getPoint(u, cam);
    st.looks.getPoint(u, look);
  };

  // ── Pinned labels ──────────────────────────────────────────────────────────
  const tags = places.flatMap((p) =>
    (p.tags ?? []).map((tag) => {
      const el = document.createElement("span");
      el.className = "label absolute left-0 top-0 whitespace-nowrap bg-bg/80 px-1.5 py-0.5 text-ink-2";
      el.style.opacity = "0";
      el.textContent = tag.text;
      o.tagLayer.appendChild(el);
      return { el, tag, place: p, half: 0 };
    }),
  );

  // ── Glow ───────────────────────────────────────────────────────────────────
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const BLOOM = narrow ? 0.7 : 0.85;
  // A high threshold, so only the glowing pieces bloom, not lit surfaces.
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM, 0.55, 0.74);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const resize = () => {
    const w = o.mount.clientWidth || window.innerWidth;
    const h = o.mount.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    // Narrow screens see less of the world across, so pull the lens out a little.
    camera.fov = w / h < 0.8 ? 52 : 38;
    camera.updateProjectionMatrix();
  };
  resize();

  // ── Loop ───────────────────────────────────────────────────────────────────
  const last = beats.length - 1;
  const beatAt = () => {
    const r = o.track.getBoundingClientRect();
    const run = o.track.offsetHeight - window.innerHeight;
    return run > 0 ? Math.min(1, Math.max(0, -r.top / run)) * last : 0;
  };
  let b = beatAt();
  // The camera leans a little toward the pointer: `lean` is where to, `leaning` eases after it.
  let lean = { x: 0, y: 0 };
  const leaning = { x: 0, y: 0 };
  const onPointer = (e: PointerEvent) => {
    lean = { x: e.clientX / window.innerWidth - 0.5, y: e.clientY / window.innerHeight - 0.5 };
  };
  if (!reduce && window.matchMedia("(hover: hover) and (pointer: fine)").matches) window.addEventListener("pointermove", onPointer, { passive: true });

  const at = new THREE.Vector3();
  const look = new THREE.Vector3();
  const camA = new THREE.Vector3();
  const camB = new THREE.Vector3();
  const lookA = new THREE.Vector3();
  const lookB = new THREE.Vector3();
  const proj = new THREE.Vector3();
  let raf = 0;
  let then = performance.now();
  let lastTerrain = -1;
  const start = then;
  let shownAt = 0;
  const terrainAt = new THREE.Vector3(Infinity, 0, Infinity);

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    // Nothing to draw once the flight has scrolled away.
    const r = o.track.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= window.innerHeight) return;
    const dt = Math.min(0.05, (now - then) / 1000);
    then = now;
    const t = reduce ? 0 : (now - start) / 1000;
    b += (beatAt() - b) * (reduce ? 1 : 1 - Math.exp(-dt * 4.5));

    // Stories first, since they move the camera. The one the camera is parked at plays on
    // a loop: a short hold on each step, then the move to the next; a longer hold at the
    // end, then it winds back and plays again. Stepping by hand takes over, and it plays
    // on by itself after a few seconds without input. The others go back to their arrival
    // once the camera is well away.
    const parked = Math.round(b);
    const isParked = Math.abs(b - parked) < 0.35;
    for (const st of stories) {
      const d = Math.abs(b - st.beat);
      const end = st.steps - 1;
      if (isParked && st.beat === parked) {
        if (st.target !== null) {
          glide(st, st.target, 0.38, dt);
          if (!reduce && now - st.touchedAt > IDLE_MS) {
            st.clock = st.target;
            st.target = null;
          }
        } else if (!reduce) {
          if (st.rewinding) {
            glide(st, -1, st.place.rewind ?? 0.55, dt);
            if (st.s < -0.99) {
              st.s = st.clock = -1;
              st.v = 0;
              st.rewinding = false;
            }
          } else if (st.clock >= end) {
            st.s = end;
            st.held += dt;
            if (st.held > END_HOLD && st.steps > 1) {
              st.held = 0;
              st.rewinding = true;
            }
          } else {
            st.clock = Math.min(end, st.clock + dt / (st.clock < 0 ? ARRIVE : STEP_SECONDS));
            const whole = Math.floor(st.clock);
            st.s = whole + smooth(HOLD, 1, st.clock - whole);
            st.v = 0;
          }
        }
      } else if (d > 1.1) {
        st.s = st.clock = reduce && st.steps === 1 ? 0 : -1;
        st.v = 0;
        st.target = null;
        st.rewinding = false;
        st.held = 0;
      }
      groups[places.indexOf(st.place)].visible = d < 2.2;
      if (d < 1.6) st.place.update(st.s, t, dt);
    }

    // The camera dwells at each beat and only travels through the middle of the scroll
    // between two, rising on the way like a flight.
    const i0 = Math.min(last - 1, Math.floor(b));
    const g = smooth(0.18, 0.82, b - i0);
    pose(i0, camA, lookA);
    pose(i0 + 1, camB, lookB);
    at.copy(camA).lerp(camB, g);
    at.y += Math.sin(Math.PI * g) * 22;
    look.copy(lookA).lerp(lookB, g);
    const ease = 1 - Math.exp(-dt * 4);
    leaning.x += (lean.x - leaning.x) * ease;
    leaning.y += (lean.y - leaning.y) * ease;
    camera.position.set(at.x + leaning.x * 4, at.y - leaning.y * 2.5, at.z);
    camera.lookAt(look);
    lit.sort((p, q) => Math.abs(p.z - look.z) - Math.abs(q.z - look.z));
    pools.forEach((l, i) => l.position.set(lit[i].x, 24, lit[i].z));

    if (lastTerrain < 0 || (!reduce && now - lastTerrain > 50) || Math.abs(look.z - terrainAt.z) > CELL * 3 || Math.abs(look.x - terrainAt.x) > CELL * 3) {
      lastTerrain = now;
      terrainAt.set(look.x, 0, look.z);
      buildTerrain(t, look.x, look.z);
    }
    for (let i = 0; i < dustN; i++) {
      dustPos[i * 3] = wrap(dustBase[i * 3], DUST.w, look.x);
      dustPos[i * 3 + 1] = dustBase[i * 3 + 1];
      dustPos[i * 3 + 2] = wrap(dustBase[i * 3 + 2], DUST.d, look.z);
    }
    dustGeo.attributes.position.needsUpdate = true;

    const beat = reduce ? 0 : pulse();
    bloom.strength = BLOOM + beat * 0.5;
    composer.render();
    // Fade in once drawn; fade out as the flight scrolls away, so it dissolves into the page.
    const leaving = Math.min(1, Math.max(0, (window.innerHeight - r.bottom) / (window.innerHeight * 0.5)));
    if (!shownAt) {
      shownAt = now;
      renderer.domElement.style.transition = "opacity 1.2s ease";
    } else if (now - shownAt > 1300) renderer.domElement.style.transition = "none";
    renderer.domElement.style.opacity = (1 - leaving).toFixed(3);

    o.panels().forEach((el, i) => {
      if (!el) return;
      const d = Math.abs(b - i);
      const op = 1 - smooth(0.26, 0.5, d);
      el.style.opacity = op.toFixed(3);
      el.style.transform = `translateY(${((b - i) * -24).toFixed(1)}px)`;
      // Faded panels stay in the page for screen readers and the Tab key; they just can't be clicked.
      el.style.pointerEvents = op > 0.5 ? "auto" : "none";
    });
    // Each project's step captions and dots follow its story.
    for (const st of stories) {
      if (Math.abs(b - st.beat) > 0.6) continue;
      const panel = o.panels()[st.beat];
      if (!panel) continue;
      st.captions ??= [...panel.querySelectorAll<HTMLElement>("[data-step]")];
      st.dots ??= [...panel.querySelectorAll<HTMLElement>("[data-dot]")];
      const cur = Math.max(0, st.s);
      st.captions.forEach((c, j) => {
        const op = 1 - smooth(0.3, 0.5, Math.abs(cur - j));
        c.style.opacity = op.toFixed(3);
        c.style.transform = `translateY(${((j - cur) * 10).toFixed(1)}px)`;
        c.style.pointerEvents = op > 0.5 ? "auto" : "none";
      });
      st.dots.forEach((dot, j) => (dot.dataset.on = String(Math.round(cur) === j)));
    }

    const w = o.mount.clientWidth;
    const h = o.mount.clientHeight;
    tags.forEach((label) => {
      const { el, tag, place } = label;
      const st = stories.find((x) => x.place === place);
      if (!st) return;
      // Only while the camera is at this place.
      const show = tag.show(st.s) * (1 - smooth(0.3, 0.6, Math.abs(b - st.beat)));
      if (show < 0.01) {
        el.style.opacity = "0";
        return;
      }
      proj.copy(tag.at()).project(camera);
      // On narrow screens the copy fills the lower half, so labels stop above it.
      const clear = narrow ? smooth(0.12, 0.24, proj.y) : 1;
      // Near an edge, a label slides in so it's never cut off; off screen, it goes.
      label.half ||= el.offsetWidth / 2 + 8;
      const x = Math.min(w - label.half, Math.max(label.half, ((proj.x + 1) / 2) * w));
      el.style.transform = `translate(${x.toFixed(1)}px, ${(((1 - proj.y) / 2) * h).toFixed(1)}px) translate(-50%, -100%)`;
      el.style.opacity = proj.z > 1 || Math.abs(proj.x) > 1 ? "0" : (show * clear).toFixed(3);
    });
  };
  const onVisibility = () => {
    if (document.visibilityState === "hidden") {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (!raf) {
      then = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  const ro = new ResizeObserver(resize);
  ro.observe(o.mount);
  document.addEventListener("visibilitychange", onVisibility);
  raf = requestAnimationFrame(frame);

  const step: WorldHandle["step"] = (dir) => {
    const i = Math.round(b);
    const st = storyAt(i);
    if (!st || Math.abs(b - i) > 0.4) return "none";
    const current = st.target ?? Math.round(st.s);
    const next = current + dir;
    if (next > st.steps - 1) return "next";
    if (next < 0 && current <= 0) return "prev";
    st.target = Math.max(0, next);
    st.touchedAt = performance.now();
    st.rewinding = false;
    st.held = 0;
    return "ok";
  };

  const seek = (to: number) => {
    const st = storyAt(Math.round(b));
    if (!st) return;
    st.target = to;
    st.touchedAt = performance.now();
    st.rewinding = false;
    st.held = 0;
  };

  const dispose = () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("pointermove", onPointer);
    document.removeEventListener("visibilitychange", onVisibility);
    tags.forEach(({ el }) => el.remove());
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose?.();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else {
        (mat as THREE.MeshBasicMaterial | undefined)?.map?.dispose();
        mat?.dispose?.();
      }
    });
    composer.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };

  return { dispose, step, seek };
}
