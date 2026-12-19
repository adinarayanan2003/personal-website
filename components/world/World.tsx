"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import Link from "next/link";

import { PlayButton } from "@/components/site/GameWindow";
import { LocalTime } from "@/components/site/LocalTime";
import { useThemeName } from "@/components/site/ThemeSwitch";
import { ArrowRight, ArrowUpRight } from "@/components/ui/icons";
import { projects, site, type Project } from "@/lib/data";

import { BEAT_VH, beatsFor, type Beat } from "./timeline";

/** The projects the flight visits, in order. Each has a place built for it in places/. */
const ROUTE = ["subcompiq", "diag-ai", "owly", "agentic-video-editor", "expos"];
const flight = ROUTE.map((slug) => projects.find((p) => p.slug === slug)).filter((p): p is Project => !!p);
const beats = beatsFor(flight.map((p) => ({ slug: p.slug, steps: p.dive?.length ?? 0 })));
const firstArrive = beats.findIndex((b) => b.kind === "arrive");
const bySlug = (slug: string) => flight.find((p) => p.slug === slug)!;
const two = (n: number) => String(n).padStart(2, "0");

/**
 * The top of the homepage: a 3D world the camera flies through as the page scrolls,
 * from the opening shot through every project (see engine.ts), with one text panel per
 * beat of the flight. Falls back to the flat hero and work grid without WebGL.
 */
export function World({ fallback }: { fallback: ReactNode }) {
  const theme = useThemeName();
  const trackRef = useRef<HTMLElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const panels = useRef<(HTMLElement | null)[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    const mount = mountRef.current;
    const tagLayer = tagRef.current;
    if (!track || !mount || !tagLayer) return;
    let disposed = false;
    let cleanup = () => {};
    void import("./engine").then(({ createWorld }) => {
      if (disposed) return;
      cleanup = createWorld({ mount, track, tagLayer, beats, panels: () => panels.current, onFail: () => setFailed(true) });
    });
    // A new theme rebuilds the world in its colours.
    return () => {
      disposed = true;
      cleanup();
    };
  }, [theme]);

  // Tabbing to a link in a panel flies the camera to that panel's beat.
  const goTo = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const run = track.offsetHeight - window.innerHeight;
    const target = track.getBoundingClientRect().top + window.scrollY + (run * i) / (beats.length - 1);
    if (Math.abs(window.scrollY - target) > 40) window.scrollTo({ top: target });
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

      <div className="sticky top-0 h-svh overflow-hidden">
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
          />
        ))}
      </div>
    </section>
  );
}

function Panel({ beat, first, panelRef, onFocus }: { beat: Beat; first: boolean; panelRef: (el: HTMLElement | null) => void; onFocus: () => void }) {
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
  if (beat.kind === "arrive") {
    return (
      <article {...common} aria-labelledby={`${p.slug}-title`} className="page-x absolute inset-x-0 bottom-[10vh] sm:bottom-[14vh]">
        <p className="label">{p.label}</p>
        <h2 id={`${p.slug}-title`} className="mt-3 text-[clamp(30px,5vw,52px)] font-semibold leading-[1.02] tracking-[-0.04em] text-ink">
          {p.title}
        </h2>
        <p className="mt-4 max-w-[480px] text-[15.5px] leading-relaxed text-ink-2">
          {p.summary}
          {p.outcome ? <span className="text-accent-hi"> {p.outcome}.</span> : null}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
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

  const st = p.dive![beat.step];
  return (
    <div {...common} className="page-x absolute inset-x-0 bottom-[10vh] sm:bottom-[14vh]">
      <p className="label">
        {p.title} · {two(beat.step + 1)} / {two(p.dive!.length)}
      </p>
      <h3 className="mt-3 text-[clamp(26px,4vw,40px)] font-semibold leading-[1.05] tracking-[-0.03em] text-ink">{st.title}</h3>
      <p className="mt-3 max-w-[420px] text-[15.5px] leading-relaxed text-ink-2">{st.text}</p>
    </div>
  );
}
