import * as THREE from "three";

import type { PlaceKit } from "./kit";

export type Cell = { x: number; y: number; z: number; hex: string };

/** Read a picture drawn in characters into cells, bottom row at y = 0, centred on x and pushed back `depth` cells. */
export function sprite(rows: string[], colours: Record<string, string>, depth = 1): Cell[] {
  const w = rows[0].length;
  const out: Cell[] = [];
  rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      const hex = colours[ch];
      if (!hex) return;
      for (let d = 0; d < depth; d++) out.push({ x: c - (w - 1) / 2, y: rows.length - 1 - r, z: (depth - 1) / 2 - d, hex });
    }),
  );
  return out;
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const s = new THREE.Vector3();

/** Many cubes drawn as one object. `glowing` ones are unlit and bright enough to bloom. */
export function voxels(kit: PlaceKit, cells: Cell[], size: number, glowing = 0) {
  const mat = glowing
    ? new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.1, emissive: 0x000000 });
  const mesh = new THREE.InstancedMesh(kit.cube, mat, cells.length);
  mesh.frustumCulled = false;
  cells.forEach((c, i) => {
    put(mesh, i, c.x * size, c.y * size, c.z * size, size * 0.94);
    mesh.setColorAt(i, glowing ? kit.hot(c.hex, glowing) : kit.col(c.hex));
  });
  kit.scene.add(mesh);
  return mesh;
}

export function put(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) {
  mesh.setMatrixAt(i, m4.compose(p.set(x, y, z), q, s.set(sx, sy, sz)));
}

const DIGITS: Record<string, string[]> = {
  "0": ["###", "#.#", "#.#", "#.#", "###"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["###", "..#", "###", "#..", "###"],
  "3": ["###", "..#", ".##", "..#", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"],
  "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"],
  "7": ["###", "..#", "..#", ".#.", ".#."],
};
export const digits = (n: number) => [0, 1, 2, 3, 4].map((r) => [...String(n)].map((d) => DIGITS[d][r]).join("."));
