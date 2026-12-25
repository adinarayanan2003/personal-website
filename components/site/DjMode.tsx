"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { usePathname } from "next/navigation";

import { BeatMakerButton } from "@/components/site/BeatMaker";
import { BPM, bands, getBpm, isOn, pulse, start, stop, subscribe, toggle } from "@/lib/dj";
import { hexToRGBA32 } from "@/lib/pixel";
import { PALETTE } from "@/lib/theme";

const ROWS = 7;
/** Spectrum colours: bottom rows cool, top rows warm, like the mixer meters. */
const RAMP = PALETTE.spectrum.map((c) => hexToRGBA32(c));
const DIM = hexToRGBA32(PALETTE.spectrumBase);

export function useDjOn() {
  return useSyncExternalStore(subscribe, isOn, () => false);
}

/**
 * Type "dj" anywhere (or press play on the DJing card) to start a short loop. While it
 * plays, a pixel spectrum runs along the bottom of the screen and a pill up top shows how
 * to stop it. Escape, typing "dj" again or the stop button ends it.
 */
export function DjMode() {
  const playing = useDjOn();
  const bpm = useSyncExternalStore(subscribe, getBpm, () => BPM);
  const { armed, mute } = useAutoplay(usePathname() === "/");
  const opening = useOnOpening();

  useEffect(() => {
    let last = "";
    let lastAt = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (e.key === "Escape" && isOn()) {
        stop();
        return;
      }
      const key = e.key.toLowerCase();
      const now = performance.now();
      if (key === "j" && last === "d" && now - lastAt < 900) {
        toggle();
        last = "";
        return;
      }
      last = key;
      lastAt = now;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!playing) return armed && opening ? <Armed onMute={mute} /> : null;
  return (
    <>
      <Spectrum />
      <div className="fade-in pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
        <div
          role="status"
          data-dj-control
          className="glass px-frame px-sm pointer-events-auto flex h-10 items-center gap-3 pl-4 pr-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-2 [--frame:var(--color-line-2)]"
        >
          <BeatDot />
          <span>DJ mode</span>
          <span className="text-muted">{bpm} BPM</span>
          <span className="hidden text-muted sm:inline">Esc to stop</span>
          <button
            type="button"
            onClick={stop}
            className="px-frame px-sm h-7 bg-ink px-3 text-[11px] font-medium text-bg [--frame:transparent] transition-colors hover:bg-accent-hi"
          >
            Stop
          </button>
        </div>
      </div>
    </>
  );
}

/** True while the opening screen is still the one in view. */
function useOnOpening() {
  const [top, setTop] = useState(true);
  useEffect(() => {
    const read = () => setTop(window.scrollY < window.innerHeight * 0.5);
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);
  return top;
}

const AUTOPLAY_KEY = "dj-autoplay";

const readOff = () => {
  try {
    // An older version remembered "off" for good; it's per visit now.
    localStorage.removeItem(AUTOPLAY_KEY);
    return sessionStorage.getItem(AUTOPLAY_KEY) === "off";
  } catch {
    return false;
  }
};
const remember = (v: "on" | "off") => {
  try {
    if (v === "off") sessionStorage.setItem(AUTOPLAY_KEY, "off");
    else sessionStorage.removeItem(AUTOPLAY_KEY);
  } catch {
    // Not remembered; harmless.
  }
};

/**
 * On the homepage, the set starts on the visitor's first click, tap or keypress. Browsers
 * don't allow sound before one, and scrolling doesn't count, so until then it's "armed"
 * and a small pill says so. Stopping or muting it holds for the rest of the visit.
 */
function useAutoplay(enabled: boolean) {
  const [armed, setArmed] = useState(false);
  const disarmRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!enabled) return;
    let auto = false; // the current set was started by this hook
    let was = isOn();
    const unsubscribe = subscribe(() => {
      const now = isOn();
      if (was && !now && auto) remember("off");
      if (!was && now && !auto) remember("on");
      if (now) disarmRef.current(); // started some other way: no need to stay armed
      if (!now) auto = false;
      was = now;
    });
    if (readOff() || isOn()) return unsubscribe;

    const kick = (e: Event) => {
      // Only from the opening screen: further down, a click means something else.
      if (window.scrollY >= window.innerHeight * 0.5) return;
      // Let the DJ controls do their own thing, or they would start it and stop it in one go.
      if ((e.target as Element | null)?.closest?.("[data-dj-control], [role='dialog']")) return;
      if (e instanceof KeyboardEvent) {
        const k = e.key.toLowerCase();
        if (e.metaKey || e.ctrlKey || e.altKey || k === "escape" || k === "d" || k === "j") return;
      }
      disarm();
      if (isOn()) return;
      auto = true;
      void start();
    };
    // Mouse: on press. Touch: on lift, which is what browsers count as a tap.
    const onPointer = (e: PointerEvent) => (e.pointerType === "touch" ? e.type === "pointerup" : e.type === "pointerdown") && kick(e);
    const disarm = () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("pointerup", onPointer, true);
      window.removeEventListener("keydown", kick, true);
      setArmed(false);
    };
    disarmRef.current = disarm;
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("pointerup", onPointer, true);
    window.addEventListener("keydown", kick, true);
    setArmed(true);
    return () => {
      disarm();
      unsubscribe();
    };
  }, [enabled]);

  return {
    armed,
    mute: () => {
      remember("off");
      disarmRef.current();
    },
  };
}

/** Before the first click: the set is ready, and here's how to keep it quiet. */
function Armed({ onMute }: { onMute: () => void }) {
  return (
    <div className="fade-in pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4" style={{ "--d": "1200ms" } as React.CSSProperties}>
      <div
        data-dj-control
        className="glass px-frame px-sm pointer-events-auto flex h-10 items-center gap-3 pl-4 pr-1.5 [--frame:var(--color-line-2)] font-mono text-[11px] uppercase tracking-[0.1em] text-ink-2"
      >
        <span aria-hidden className="blink block size-[7px] bg-warm" />
        <button type="button" onClick={() => void start()} className="transition-colors hover:text-ink">
          <span className="sm:hidden">Tap for sound</span>
          <span className="hidden sm:inline">DJ set ready · click anywhere</span>
        </button>
        <button type="button" onClick={onMute} className="h-7 px-3 text-[11px] text-muted transition-colors hover:text-ink">
          Mute
        </button>
      </div>
    </div>
  );
}

/** A square that flashes on every kick. */
function BeatDot() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const p = pulse();
      if (ref.current) ref.current.style.opacity = String(0.25 + p * 0.75);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <span ref={ref} aria-hidden className="block size-[7px] bg-warm" />;
}

/** Pixel spectrum analyser pinned to the bottom edge of the viewport. */
function Spectrum() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let image: ImageData | null = null;
    let pixels: Uint32Array | null = null;
    let cols = 0;
    let peaks: number[] = [];
    const resize = () => {
      // Smaller pixels on phones, so the strip stays below the hero's caption line.
      const cell = window.innerWidth < 640 ? 3 : 4;
      cols = Math.ceil(window.innerWidth / cell);
      canvas.width = cols;
      canvas.height = ROWS;
      canvas.style.width = `${cols * cell}px`;
      canvas.style.height = `${ROWS * cell}px`;
      image = ctx.createImageData(cols, ROWS);
      pixels = new Uint32Array(image.data.buffer);
      peaks = new Array(cols).fill(0);
    };

    let raf = 0;
    let lastDraw = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      // Stepped at about 20 fps, the same chunky motion as the rest of the pixel work.
      if (now - lastDraw < 50 || !image || !pixels) return;
      lastDraw = now;
      const columnsPerBand = 3;
      const level = bands(Math.ceil(cols / columnsPerBand));
      pixels.fill(0);
      for (let x = 0; x < cols; x++) {
        // Mirror around the center, so the bass sits in the middle of the screen.
        const fromCenter = Math.abs(x - cols / 2) / (cols / 2);
        const band = Math.min(level.length - 1, Math.floor(fromCenter * level.length));
        const h = Math.round(level[band] * ROWS);
        peaks[x] = Math.max(h, peaks[x] - 0.35);
        for (let y = 0; y < ROWS; y++) {
          const row = ROWS - 1 - y;
          const i = row * cols + x;
          if (y < h) pixels[i] = RAMP[y];
          else if (y === Math.round(peaks[x]) && y > 0) pixels[i] = RAMP[Math.min(ROWS - 1, y)];
          else if (y === 0) pixels[i] = DIM;
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);
    if (!reduce) raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pixelated fade-in pointer-events-none fixed bottom-0 left-0 z-40 block motion-reduce:hidden"
    />
  );
}

/** Play/stop control for the DJing card, so touch screens can start the set too. */
export function DjPlayButton() {
  const playing = useDjOn();
  return (
    <div data-dj-control className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5">
      <button type="button" onClick={toggle} aria-pressed={playing} className="text-link text-[14px]">
        {playing ? (
          <svg viewBox="0 0 8 8" aria-hidden className="size-2.5" shapeRendering="crispEdges" fill="currentColor">
            <rect x="1" y="1" width="6" height="6" />
          </svg>
        ) : (
          <svg viewBox="0 0 8 8" aria-hidden className="size-2.5" shapeRendering="crispEdges" fill="currentColor">
            <path d="M1 0h2v1H1zM1 1h3v1H1zM1 2h4v1H1zM1 3h5v2H1zM1 5h4v1H1zM1 6h3v1H1zM1 7h2v1H1z" />
          </svg>
        )}
        {playing ? "Stop the music" : "Play a short set"}
      </button>
      <BeatMakerButton />
      <span className="label hidden text-muted [@media(hover:hover)]:inline">or type DJ anywhere</span>
    </div>
  );
}
