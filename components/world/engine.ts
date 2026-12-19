import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

import { pulse } from "@/lib/dj";
import { createValueNoise } from "@/lib/pixel";
import { THEMES, getTheme } from "@/lib/theme";

import { V, smooth, type Place, type PlaceKit } from "./kit";
import { diag } from "./places/diag";
import { expos } from "./places/expos";
import { owly } from "./places/owly";
import { subcompiq } from "./places/subcompiq";
import { video } from "./places/video";
import type { Beat } from "./timeline";

/**
 * The homepage world: one scene the camera flies through as the page scrolls. It opens
 * over a voxel landscape, then visits each project, built as a place, one story step per
 * screen of scrolling, and finally rises over the whole route.
 *
 * Client only, and loaded with import() so three.js stays out of the first paint.
 */

/** Where each project stands. The route winds away from the camera, one place every 135 units. */
const PLACES: { slug: string; build: (kit: PlaceKit, at: THREE.Vector3) => Place; at: THREE.Vector3 }[] = [
  { slug: "subcompiq", build: subcompiq, at: V(0, 0, -40) },
  { slug: "diag-ai", build: diag, at: V(60, 0, -175) },
  { slug: "owly", build: owly, at: V(-10, 0, -310) },
  { slug: "agentic-video-editor", build: video, at: V(55, 0, -445) },
  { slug: "expos", build: expos, at: V(0, 0, -580) },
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

export function createWorld(o: WorldOptions): () => void {
  // Check first: three.js logs an error of its own when it can't get a context.
  const probe = document.createElement("canvas");
  if (!probe.getContext("webgl2") && !probe.getContext("webgl")) {
    o.onFail();
    return () => {};
  }
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    o.onFail();
    return () => {};
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = window.innerWidth < 768;
  const th = THEMES[getTheme()];
  const pal = th.scene;
  const col = (hex: string) => new THREE.Color(hex);
  const hot = (hex: string, k: number) => col(hex).multiplyScalar(k);
  const BG = col(th.css.bg);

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
  const places = PLACES.map((p) => p.build(kit, p.at.clone()));
  // A pool of light under each place, so the ground beneath it glows.
  for (const p of places) {
    const l = new THREE.PointLight(col(pal[4]), 480, 120, 1.5);
    l.position.set(p.anchor.x, 24, p.anchor.z);
    scene.add(l);
  }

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
  const anchors = places.map((p) => p.anchor);

  const buildTerrain = (t: number, cx: number, cz: number) => {
    const m = terrain.instanceMatrix.array as Float32Array;
    const c = terrain.instanceColor!.array as Float32Array;
    // Snap the window to the grid so columns stay put as it moves.
    const x0 = Math.round(cx / CELL - NX / 2) * CELL + CELL / 2;
    const z0 = Math.round(cz / CELL - NZ / 2) * CELL + CELL / 2;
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
        let h = (Math.pow(big, 1.9) * 21 + fine * 3.5) * basin + 0.3;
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
  const beats = o.beats;
  const cams: THREE.Vector3[] = [];
  const looks: THREE.Vector3[] = [];
  const firstStep: Record<string, number> = {};
  beats.forEach((b, i) => {
    if (b.kind === "hero") {
      cams.push(V(6, 40, 118));
      // On wide screens the opening shot looks a little left, so the first place sits in the open right third.
      looks.push(V(narrow ? 0 : -24, 18, -60));
    } else if (b.kind === "outro") {
      // Pull up and back from the last place, the route behind it fading into the fog.
      cams.push(V(44, 78, -690));
      looks.push(V(4, 6, -566));
    } else {
      const p = places.find((x) => x.slug === b.slug)!;
      // A step without a view of its own (the copy grew a step) holds the last one.
      const v = p.views[Math.min(p.views.length - 1, b.kind === "arrive" ? 0 : b.step! + 1)];
      cams.push(v.cam.clone());
      looks.push(v.look.clone());
      if (b.kind === "step" && b.step === 0) firstStep[p.slug] = i;
    }
  });
  const camPath = new THREE.CatmullRomCurve3(cams, false, "centripetal");
  const lookPath = new THREE.CatmullRomCurve3(looks, false, "centripetal");

  // ── Pinned labels ──────────────────────────────────────────────────────────
  const tags = places.flatMap((p) =>
    (p.tags ?? []).map((tag) => {
      const el = document.createElement("span");
      el.className = "label absolute left-0 top-0 whitespace-nowrap text-[10.5px] text-ink-2";
      el.style.opacity = "0";
      el.textContent = tag.text;
      o.tagLayer.appendChild(el);
      return { el, tag, place: p };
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
  let lean = { x: 0, y: 0 };
  const onPointer = (e: PointerEvent) => {
    lean = { x: e.clientX / window.innerWidth - 0.5, y: e.clientY / window.innerHeight - 0.5 };
  };
  if (!reduce && window.matchMedia("(hover: hover) and (pointer: fine)").matches) window.addEventListener("pointermove", onPointer, { passive: true });

  const at = new THREE.Vector3();
  const look = new THREE.Vector3();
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

    camPath.getPoint(b / last, at);
    lookPath.getPoint(b / last, look);
    camera.position.set(at.x + lean.x * 4, at.y - lean.y * 2.5, at.z);
    camera.lookAt(look);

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

    // Each place runs its story only while the camera is near it.
    places.forEach((p) => {
      if (firstStep[p.slug] === undefined) return;
      const phase = b - firstStep[p.slug];
      if (phase > -3.5 && phase < p.views.length + 1.5) p.update(phase, t, dt);
    });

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
    const w = o.mount.clientWidth;
    const h = o.mount.clientHeight;
    tags.forEach(({ el, tag, place }) => {
      const phase = b - firstStep[place.slug];
      // Only while the camera is at this place.
      const near = smooth(-1.4, -0.9, phase) * (1 - smooth(place.views.length - 1.6, place.views.length - 1.1, phase));
      const show = tag.show(phase) * near;
      if (show < 0.01) {
        el.style.opacity = "0";
        return;
      }
      proj.copy(tag.at()).project(camera);
      el.style.transform = `translate(${(((proj.x + 1) / 2) * w).toFixed(1)}px, ${(((1 - proj.y) / 2) * h).toFixed(1)}px) translate(-50%, -100%)`;
      el.style.opacity = proj.z > 1 ? "0" : show.toFixed(3);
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

  return () => {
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
}
