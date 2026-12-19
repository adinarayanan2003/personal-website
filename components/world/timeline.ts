/**
 * The flight as a list of beats, one per screen of scrolling: the opening shot, then for
 * each project an arrival and one beat per story step, then a final rise over the route.
 * Shared by the engine (camera keyframes) and the page (one text panel per beat), so the
 * two always line up. No three.js in here, so the page can import it without loading it.
 */

export type Beat =
  | { kind: "hero" }
  | { kind: "arrive"; slug: string; step?: undefined }
  | { kind: "step"; slug: string; step: number }
  | { kind: "outro" };

/** How much scrolling each beat takes, in viewport heights. */
export const BEAT_VH = 90;

export function beatsFor(places: { slug: string; steps: number }[]): Beat[] {
  return [
    { kind: "hero" },
    ...places.flatMap(({ slug, steps }): Beat[] => [
      { kind: "arrive", slug },
      ...Array.from({ length: steps }, (_, step): Beat => ({ kind: "step", slug, step })),
    ]),
    { kind: "outro" },
  ];
}
