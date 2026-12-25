import { V, type PlaceKit } from "../kit";

/** A shot of a subject from an offset, framed clear of the copy: right of centre, or high up on a phone. */
export function shot(kit: PlaceKit, p: { x: number; y: number; z: number }, off: [number, number, number], aside = 9, drop = 8) {
  const cam = V(p.x + off[0], p.y + off[1], p.z + off[2]);
  const look = V(p.x, p.y, p.z);
  if (kit.narrow) look.y -= drop;
  else {
    const len = Math.hypot(off[0], off[2]);
    look.x -= (off[2] / len) * aside;
    look.z += (off[0] / len) * aside;
  }
  return { cam, look };
}
