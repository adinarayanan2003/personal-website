import * as THREE from "three";

import { lamp, solid, type PlaceKit } from "./kit";
import { sprite, voxels, type Cell } from "./voxels";

/** The same kit, building into a group, so an object can be moved and turned as one. */
export function inGroup(kit: PlaceKit, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  kit.scene.add(g);
  return { g, k: { ...kit, scene: g as unknown as THREE.Scene } };
}

/** A box placed by its centre. */
export function box(kit: PlaceKit, hex: string, size: [number, number, number], x: number, y: number, z: number, glow = 0.22) {
  const m = solid(kit, hex, size, glow);
  m.position.set(x, y, z);
  return m;
}
export function light(kit: PlaceKit, hex: string, size: [number, number, number], x: number, y: number, z: number, k = 1.4) {
  const m = lamp(kit, hex, size, k);
  m.position.set(x, y, z);
  return m;
}

/** The owl. With `director`, it wears a cap and stands as the boss of a film set. */
export function owl(kit: PlaceKit, director = false) {
  const { pal } = kit;
  const { g, k } = inGroup(kit);
  const face = { B: pal[7], W: pal[8], I: pal[12], K: pal[9], O: pal[4] };
  const body = ["B.......B", "BB.....BB", "BBBBBBBBB", "BIIIBIIIB", "BIKIBIKIB", "BIIIOIIIB", "BBBBOBBBB", "BBWWWWWBB", "BBWBWBWBB", "BBWWWWWBB", ".BWBWBWB.", ".BBWWWBB.", "..O...O.."];
  const cells = sprite(body, face, 5);
  if (director) {
    for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) cells.push({ x, y: 11, z, hex: pal[4] });
    for (let x = -2; x <= 2; x++) for (let z = -1; z <= 1; z++) cells.push({ x, y: 12, z, hex: pal[4] });
    for (let x = -3; x <= 3; x++) cells.push({ x, y: 11, z: 3, hex: pal[5] });
  }
  voxels(k, cells, 0.95);
  const lids = [-1.9, 1.9].map((x) => box(k, pal[7], [2.9, 2.9, 0.4], x, 7.6, 2.4, 0.2));
  return { g, blink: (t: number) => lids.forEach((m) => (m.visible = t % 3.4 < 0.14)) };
}

/** The chunky old computer: a screen with a few lines on it, a foot and a keyboard. */
export function computer(kit: PlaceKit, x: number, y: number, z: number) {
  const { pal } = kit;
  const { g, k } = inGroup(kit, x, y, z);
  box(k, pal[11], [9, 7.4, 6], 0, 5.4, 0);
  box(k, pal[10], [5, 1.4, 4], 0, 1, 0);
  box(k, pal[9], [7.4, 5.6, 0.3], 0, 5.6, 3.05, 0.05);
  box(k, pal[11], [9, 0.8, 3], 0, 0.6, 5.8);
  const text = [4.5, 3, 5.2, 2].map((w, i) => light(k, pal[5], [w, 0.5, 0.2], -3 + w / 2, 7.4 - i * 1.15, 3.3, 1.3));
  const cursor = light(k, pal[8], [0.6, 0.8, 0.2], -0.4, 3.95, 3.35, 2);
  return {
    g,
    update(t: number) {
      const typed = (t * 4) % 22;
      text.forEach((m, i) => (m.visible = typed > i * 3));
      cursor.visible = Math.floor(t * 2) % 2 === 0;
    },
  };
}

/** A beetle, facing +z, with legs that scuttle. */
export function beetle(kit: PlaceKit) {
  const { pal } = kit;
  const { g, k } = inGroup(kit);
  const cells: Cell[] = [];
  // Looking down on it: rows run from tail to head, each with a height.
  [
    [1, 2], [2, 3], [3, 4], [3, 4], [3, 4], [2, 3], [2, 2], [1, 2],
  ].forEach(([half, h], r) => {
    for (let x = -half; x <= half; x++)
      for (let y = 0; y < h - (Math.abs(x) === half ? 1 : 0); y++) {
        const head = r > 5;
        const split = x === 0 && !head;
        const spot = !head && Math.abs(x) === 2 && (r === 2 || r === 4);
        cells.push({ x, y, z: r - 3.5, hex: head || spot ? pal[9] : split ? pal[6] : pal[8] });
      }
  });
  const shell = voxels(k, cells, 0.62);
  shell.position.y = 0.9;
  const mat = shell.material as THREE.MeshStandardMaterial;
  mat.emissive.copy(kit.col(pal[8])).multiplyScalar(0.22);
  [-0.6, 0.6].forEach((x) => {
    light(k, pal[12], [0.4, 0.4, 0.25], x, 1.7, 2.5, 1.2);
    box(k, pal[11], [0.18, 0.18, 1.4], x * 1.3, 2.2, 3, 0.3).rotation.x = -0.5;
  });
  const legs = [-1, 1].flatMap((side) =>
    [-1.3, 0, 1.3].map((z, i) => {
      const hip = new THREE.Group();
      hip.position.set(side * 1.6, 1.1, z);
      g.add(hip);
      const m = box({ ...kit, scene: hip as unknown as THREE.Scene }, pal[11], [2, 0.26, 0.26], side * 0.9, -0.35, 0, 0.3);
      m.rotation.z = side * -0.4;
      return { hip, side, i };
    }),
  );
  return {
    g,
    scuttle: (t: number, amount: number) => legs.forEach(({ hip, side, i }) => (hip.rotation.y = Math.sin(t * 16 + i * 2.1 + (side > 0 ? Math.PI : 0)) * 0.45 * amount)),
  };
}

/** A sealed envelope. */
export function envelope(kit: PlaceKit, size = 0.34) {
  const { pal } = kit;
  const { g, k } = inGroup(kit);
  const m = voxels(k, sprite(["OWWWWWWWO", "WOWWWWWOW", "WWOWWWOWW", "WWWOROWWW", "WWWWWWWWW", "WWWWWWWWW"], { W: pal[12], O: pal[11], R: pal[8] }, 2), size);
  m.position.y = -size * 2.5;
  return g;
}

/** Turn and stretch a beam so it runs from a to b, for the joints of an arm. */
const dir = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
export function limb(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, thick: number) {
  dir.copy(b).sub(a);
  const len = dir.length();
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.scale.set(thick, len, thick);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
}
