"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import Link from "next/link";

import { PlayButton } from "@/components/site/GameWindow";
import { LocalTime } from "@/components/site/LocalTime";
import { useThemeName } from "@/components/site/ThemeSwitch";
import { ArrowRight, ArrowUpRight } from "@/components/ui/icons";
import { projects, site, type Project } from "@/lib/data";

import type { WorldHandle } from "./engine";
import { BEAT_VH, beatsFor, type Beat } from "./timeline";

/** The projects the flight visits, in order. Each has a place built for it in places/. */
const ROUTE = ["subcompiq", "diag-ai", "owly", "agentic-video-editor", "expos"];
const flight = ROUTE.map((slug) => projects.find((p) => p.slug === slug)).filter((p): p is Project => !!p);
const beats = beatsFor(flight.map((p) => ({ slug: p.slug, steps: p.dive?.length ?? 0 })));
const firstArrive = beats.findIndex((b) => b.kind === "place");
const bySlug = (slug: string) => flight.find((p) => p.slug === slug)!;
const two = (n: number) => String(n).padStart(2, "0");

/**
 * The top of the homepage: a 3D world the camera flies through as the page scrolls,
 * one screen per project (see engine.ts), with one text panel per beat. Parked at a
 * project, its story plays by itself; swiping or dragging sideways, the arrow keys, a
 * sideways trackpad scroll or the ‹ › buttons step through it by hand, and stepping past
 * either end moves on to the neighbouring project. Falls back to the flat hero and work
 * grid without WebGL.
 */
export function World({ fallback }: { fallback: ReactNode }) {
  const theme = useThemeName();
  const trackRef = useRef<HTMLElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const panels = useRef<(HTMLElement | null)[]>([]);
  const world = useRef<WorldHandle | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    const mount = mountRef.current;
    const tagLayer = tagRef.current;
    if (!track || !mount || !tagLayer) return;
    let disposed = false;
    void import("./engine").then(({ createWorld }) => {
      if (disposed) return;
      world.current = createWorld({ mount, track, tagLayer, beats, panels: () => panels.current, onFail: () => setFailed(true) });
    });
    // A new theme rebuilds the world in its colours.
    return () => {
      disposed = true;
      world.current?.dispose();
      world.current = null;
    };
  }, [theme]);

  // Sideways input steps through the story of the project on screen.
  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return;
    const onScreen = () => {
      const r = track.getBoundingClientRect();
      return r.top <= 1 && r.bottom >= window.innerHeight * 0.5;
    };
    let cooldown = 0;
    const go = (dir: 1 | -1) => {
      const now = performance.now();
      if (now < cooldown) return;
      cooldown = now + 380;
      step(dir);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.getAttribute("role") === "slider")) return;
      if (!onScreen()) return;
      e.preventDefault();
      go(e.key === "ArrowRight" ? 1 : -1);
    };
    // Trackpads scroll sideways with two fingers; mice with a tilt wheel or shift + wheel.
    let acc = 0;
    let accAt = 0;
    const onWheel = (e: WheelEvent) => {
      if (!onScreen() || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      const now = performance.now();
      if (now - accAt > 250) acc = 0;
      accAt = now;
      acc += e.deltaX;
      if (Math.abs(acc) > 70) {
        go(acc > 0 ? 1 : -1);
        acc = 0;
      }
    };
    // Swipes and drags on the scene.
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("a, button")) return;
      down = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      down = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  });

  // Tabbing to a link in a panel flies the camera to that panel's beat.
  const goTo = (i: number, smoothly = false) => {
    const track = trackRef.current;
    if (!track) return;
    const run = track.offsetHeight - window.innerHeight;
    const target = track.getBoundingClientRect().top + window.scrollY + (run * i) / (beats.length - 1);
    if (Math.abs(window.scrollY - target) > 40) window.scrollTo({ top: target, behavior: smoothly ? "smooth" : "auto" });
  };
  /** Step the story on screen; past either end, fly on to the neighbouring project. */
  const step = (dir: 1 | -1) => {
    const result = world.current?.step(dir);
    const track = trackRef.current;
    if (!track || (result !== "next" && result !== "prev")) return;
    const run = track.offsetHeight - window.innerHeight;
    const here = Math.round((-track.getBoundingClientRect().top / run) * (beats.length - 1));
    goTo(Math.min(beats.length - 1, Math.max(0, here + dir)), true);
  };

  if (failed) return <>{fallback}</>;

  return (
    <section ref={trackRef} aria-label="Selected work" className="relative" style={{ height: `${(beats.length - 1) * BEAT_VH + 100}vh` }}>
      {/* Anchors for the section rail and in-page links. */}
      <div id="top" aria-hidden className="pointer-events-none absolute inset-x-0 top-0" style={{ height: `${BEAT_VH}vh` }} />
      <div
        id="work"
        aria-hidden
        className="pointer-events-none absolute inset-x-0"
        style={{ top: `${firstArrive * BEAT_VH}vh`, height: `${(beats.length - 1 - firstArrive) * BEAT_VH}vh` }}
      />

      {/* touch-action: vertical swipes scroll the page, sideways ones are ours. */}
      <div ref={stageRef} className="sticky top-0 h-svh touch-pan-y overflow-hidden">
        <div ref={mountRef} aria-hidden className="absolute inset-0 bg-bg" />
        {/* Keeps the copy readable over the world. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,var(--color-bg)_0%,transparent_48%)] sm:bg-[linear-gradient(to_right,var(--color-bg)_0%,color-mix(in_srgb,var(--color-bg)_55%,transparent)_30%,transparent_60%)]"
        />
        <div ref={tagRef} aria-hidden className="pointer-events-none absolute inset-0" />

        {beats.map((beat, i) => (
          <Panel
            key={i}
            beat={beat}
            first={i === 0}
            panelRef={(el) => {
              panels.current[i] = el;
            }}
            onFocus={() => goTo(i)}
            onStep={step}
          />
        ))}
      </div>
    </section>
  );
}

function Panel({
  beat,
  first,
  panelRef,
  onFocus,
  onStep,
}: {
  beat: Beat;
  first: boolean;
  panelRef: (el: HTMLElement | null) => void;
  onFocus: () => void;
  onStep: (dir: 1 | -1) => void;
}) {
  // Before the world loads, only the opening panel shows.
  const style: CSSProperties = first ? {} : { opacity: 0 };
  const common = { ref: panelRef, onFocusCapture: onFocus, style };

  if (beat.kind === "hero") {
    return (
      <div {...common} className="absolute inset-0 flex flex-col">
        <div className="page-x flex flex-1 flex-col justify-end pb-[14vh] sm:justify-center sm:pb-0">
          <h1 className="max-w-[680px] text-[clamp(32px,6vw,64px)] font-semibold leading-[1.02] tracking-[-0.04em] text-ink">
            {site.headline[0]} <span className="text-ink-2">{site.headline[1]}</span>
          </h1>
          <p className="mt-6 max-w-[500px] text-[15.5px] leading-[1.65] text-ink-2 sm:text-[16.5px]">{site.intro}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
            <a href="#work" className="text-link text-[15px]">
              Selected work
              <ArrowRight className="size-3.5" />
            </a>
            <a href="#contact" className="text-link text-[15px]">
              Get in touch
              <ArrowRight className="size-3.5" />
            </a>
          </div>
        </div>
        <div className="page-x flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-6 font-mono text-[11.5px] uppercase tracking-[0.12em] text-muted sm:pb-8">
          <p className="text-ink-2">{site.location}</p>
          <p>
            <span className="text-faint">Local time </span>
            <span className="text-ink-2">
              <LocalTime timeZone={site.timeZone} />
            </span>{" "}
            IST
          </p>
        </div>
      </div>
    );
  }

  if (beat.kind === "outro") {
    return (
      <div {...common} className="page-x absolute inset-x-0 bottom-[12vh]">
        <p className="label">That&apos;s the main work</p>
        <p className="mt-3 max-w-[440px] text-[clamp(22px,3vw,30px)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
          Smaller builds, the timeline and the rest are below.
        </p>
      </div>
    );
  }

  const p = bySlug(beat.slug);
  const steps = p.dive ?? [];
  return (
    <article {...common} aria-labelledby={`${p.slug}-title`} className="page-x absolute inset-x-0 bottom-[7vh] sm:bottom-[10vh]">
      <p className="label">{p.label}</p>
      <h2 id={`${p.slug}-title`} className="mt-3 text-[clamp(30px,5vw,52px)] font-semibold leading-[1.02] tracking-[-0.04em] text-ink">
        {p.title}
      </h2>
      <p className="mt-3 max-w-[480px] text-[15px] leading-relaxed text-ink-2 sm:text-[15.5px]">
        {p.summary}
        {p.outcome ? <span className="text-accent-hi"> {p.outcome}.</span> : null}
      </p>

      {steps.length ? (
        <div className="mt-5 max-w-[460px] border-t border-line pt-4">
          {/* Every step's caption sits in the same cell; the engine fades in the current one. */}
          <ol className="grid">
            {steps.map((st, j) => (
              <li key={st.title} data-step={j} className="col-start-1 row-start-1" style={{ opacity: j === 0 ? 1 : 0 }}>
                <p className="label">
                  {two(j + 1)} / {two(steps.length)} · <span className="text-ink-2">{st.title}</span>
                </p>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{st.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex items-center gap-3">
            <StepButton dir={-1} onStep={onStep} />
            <span aria-hidden className="flex items-center gap-1.5">
              {steps.map((st, j) => (
                <span
                  key={st.title}
                  data-dot
                  data-on={j === 0}
                  className="block h-[3px] w-2 bg-line-2 transition-[width,background-color] duration-300 data-[on=true]:w-5 data-[on=true]:bg-ink"
                />
              ))}
            </span>
            <StepButton dir={1} onStep={onStep} />
            <span className="label ml-1 hidden text-[10.5px] text-faint sm:inline">Swipe or ← → to step</span>
          </div>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        {p.dive?.length ? (
          <Link href={`/work/${p.slug}`} className="text-link text-[14.5px]">
            Step by step
            <ArrowRight className="size-3.5" />
          </Link>
        ) : null}
        {p.game ? <PlayButton game={p.game} className="text-[14.5px]" /> : null}
        {p.href ? (
          <a href={p.href} target="_blank" rel="noreferrer" className="text-link text-[14.5px]">
            Visit {new URL(p.href).hostname.replace(/^www\./, "")}
            <ArrowUpRight className="up-right size-3.5" />
          </a>
        ) : null}
      </div>
    </article>
  );
}

function StepButton({ dir, onStep }: { dir: 1 | -1; onStep: (dir: 1 | -1) => void }) {
  return (
    <button
      type="button"
      onClick={() => onStep(dir)}
      aria-label={dir > 0 ? "Next step" : "Previous step"}
      className="grid size-8 place-items-center border border-line-2 text-ink-2 transition-colors hover:border-ink-2 hover:text-ink"
    >
      <ArrowRight className={dir > 0 ? "size-3.5" : "size-3.5 rotate-180"} />
    </button>
  );
}
