/**
 * The site's one colour scheme: charcoal, teal and a warm orange. The CSS tokens live in
 * globals.css; these are the same colours for everything drawn on a canvas or in 3D.
 */

import { hexToRGBA32 } from "@/lib/pixel";

export const PALETTE = {
  /** Page background; matches --color-bg. */
  bg: "#141414",
  /**
   * Scene palette, indexed like `C` in lib/scenes/engine.ts:
   * [unused, GRID, T1, T2, T3, T4, W1, W2, W3, N1, N2, N3, INK].
   */
  scene: [
    "#000000", "#232625",
    "#15383a", "#0e6c72", "#1eaab1", "#7ff3f6",
    "#46271a", "#b8653a", "#f2a068",
    "#2e2e2c", "#4f4c48", "#8f8a82",
    "#f4efe7",
  ],
  /** Ambient field levels 1..3 for the hero and contact panels. */
  field: ["#15383a", "#0e6c72", "#1eaab1"],
  /** Fields for the eras map while scrubbing, per era tone. */
  warmField: ["#2e1a11", "#5a2f1a", "#94522e"],
  neutralField: ["#222221", "#302f2d", "#45433f"],
  /** DJ spectrum rows, bottom to top, plus the dim baseline. */
  spectrum: ["#0e6c72", "#0e6c72", "#1eaab1", "#1eaab1", "#7ff3f6", "#b8653a", "#f2a068"],
  spectrumBase: "#232625",
  /** Marker shades for redacted text. */
  redact: ["#3d3b38", "#4f4c48", "#34332f", "#46433f"],
} as const;

/** Scene palette as RGBA words for ImageData, index 0 transparent. */
export const SCENE_LUT = new Uint32Array(PALETTE.scene.map((hex, i) => (i === 0 ? 0 : hexToRGBA32(hex))));
