/**
 * The flight as a list of beats, one per screen of scrolling: the opening shot, one beat
 * per stop, from the work to the contact page. A stop's story steps aren't beats:
 * they play by themselves while the camera is parked there, or step by step with
 * sideways input, so a quick scroll down the page passes each stop in one screen.
 * Shared by the engine (camera) and the page (one text panel per beat), so the two
 * always line up. No three.js in here, so the page can import it without loading it.
 */

export type Beat = { kind: "hero" } | { kind: "place"; slug: string; steps: number };

/** How much scrolling each beat takes, in viewport heights. */
export const BEAT_VH = 100;

/** Seconds each story step takes while it plays by itself: a short hold, then the move to the next. */
export const STEP_SECONDS = 3.4;

export function beatsFor(places: { slug: string; steps: number }[]): Beat[] {
  return [{ kind: "hero" }, ...places.map(({ slug, steps }): Beat => ({ kind: "place", slug, steps }))];
}
