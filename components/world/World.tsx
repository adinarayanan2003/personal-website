"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import Link from "next/link";

import { CopyEmail } from "@/components/site/CopyEmail";
import { DjPlayButton } from "@/components/site/DjMode";
import { PlayButton } from "@/components/site/GameWindow";
import { LocalTime } from "@/components/site/LocalTime";
import { ArrowRight, ArrowUpRight, GitHubIcon, LinkedInIcon, XIcon } from "@/components/ui/icons";
import { Redacted } from "@/components/ui/Redacted";
import { about, eras, moreProjects, offClock, projects, site, stack, type Project } from "@/lib/data";

import type { WorldHandle } from "./engine";
import { BEAT_VH, beatsFor, type Beat } from "./timeline";

/** Projects with a stop of their own, in order. Each has a place built for it in places/. */
const ROUTE = ["owly", "agentic-video-editor"];
const flight = ROUTE.map((slug) => projects.find((p) => p.slug === slug)).filter((p): p is Project => !!p);
const beats = beatsFor([
  ...flight.map((p) => ({ slug: p.slug, steps: p.dive?.length ?? 0 })),
  { slug: "oracle", steps: 3 },
  { slug: "systems", steps: 2 },
  { slug: "eras", steps: eras.length },
  { slug: "about", steps: 1 + offClock.length },
  { slug: "contact", steps: 1 },
]);
/** Stops that hold several projects: a list to pick from, and the chosen one's story below. */
const all = [...projects, ...moreProjects];
const pick = (...slugs: string[]) => slugs.map((slug) => all.find((p) => p.slug === slug)!);
const GROUPS: Record<string, { title: string; items: Project[] }> = {
  oracle: { title: "Oracle", items: pick("subcompiq", "diag-ai", "genparse-ai") },
  systems: { title: "Systems", items: pick("expos", "dns-resolver") },
};
const beatOf = (slug: string) => beats.findIndex((b) => b.kind === "place" && b.slug === slug);
const ANCHORS = [
  { id: "work", from: 1, to: beatOf("eras") },
  { id: "eras", from: beatOf("eras"), to: beatOf("about") },
  { id: "about", from: beatOf("about"), to: beatOf("contact") },
  { id: "contact", from: beatOf("contact"), to: beatOf("contact") + 1 },
];
const bySlug = (slug: string) => flight.find((p) => p.slug === slug)!;
const two = (n: number) => String(n).padStart(2, "0");

/**
 * The homepage: a 3D world the camera flies through as the page scrolls, one screen per
 * stop (see engine.ts), with one text panel per beat. Parked at a stop, its story plays by itself; swiping or dragging sideways, the arrow keys, a
 * sideways trackpad scroll or the ‹ › buttons step through it by hand, and stepping past
 * either end moves on to the neighbouring stop. Falls back to the flat sections without WebGL.
 */
export function World({ fallback }: { fallback: ReactNode }) {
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
    return () => {
      disposed = true;
      world.current?.dispose();
      world.current = null;
    };
  }, []);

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
      {ANCHORS.map(({ id, from, to }) => (
        <div key={id} id={id} aria-hidden className="pointer-events-none absolute inset-x-0" style={{ top: `${from * BEAT_VH}vh`, height: `${(to - from) * BEAT_VH}vh` }} />
      ))}

      {/* touch-action: vertical swipes scroll the page, sideways ones are ours. */}
      <div ref={stageRef} className="sticky top-0 h-svh touch-pan-y overflow-hidden">
        <div ref={mountRef} aria-hidden className="absolute inset-0 bg-bg" />
        {/* Keeps the copy readable over the world. */}
        <div
          aria-hidden
          className="world-scrim pointer-events-none absolute inset-0"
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
            onSeek={(i) => world.current?.seek(i)}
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
  onSeek,
}: {
  beat: Beat;
  first: boolean;
  panelRef: (el: HTMLElement | null) => void;
  onFocus: () => void;
  onStep: (dir: 1 | -1) => void;
  onSeek: (step: number) => void;
}) {
  // Before the world loads, only the opening panel shows.
  const style: CSSProperties = first ? {} : { opacity: 0 };
  const common = { ref: panelRef, onFocusCapture: onFocus, style };

  if (beat.kind === "hero") {
    return (
      <div {...common} className="absolute inset-0 flex flex-col">
        <div className="page-x flex flex-1 flex-col justify-end pb-[14vh] sm:justify-center sm:pb-0">
          <h1 className="max-w-[760px] font-display text-[clamp(40px,5.2vw,76px)] leading-[1] tracking-[-0.02em] text-ink">
            {site.headline[0]} <span className="text-ink-2 sm:block">{site.headline[1]}</span>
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
        <div className="page-x flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-6 font-mono text-[11px] uppercase tracking-[0.12em] text-muted sm:pb-8">
          <p className="text-ink-2">{site.location}</p>
          <p>
            <span className="text-muted">Local time </span>
            <span className="text-ink-2">
              <LocalTime timeZone={site.timeZone} />
            </span>{" "}
            IST
          </p>
        </div>
      </div>
    );
  }

  const heading = "font-display text-[clamp(36px,5.4vw,62px)] leading-[1] tracking-[-0.02em] text-ink";
  const place = "page-x absolute inset-x-0 bottom-[7vh] sm:bottom-[10vh]";

  const group = GROUPS[beat.slug];
  if (group) {
    return (
      <section {...common} aria-label={group.title} className={place}>
        <h2 className={heading}>{group.title}</h2>
        <ol className="mt-5 max-w-[440px] border-t border-line pt-2">
          {group.items.map((p, j) => (
            <li key={p.slug}>
              <button
                type="button"
                data-dot
                data-on={j === 0}
                onClick={() => onSeek(j)}
                className="group flex w-full items-center gap-4 py-1 text-left text-muted transition-colors duration-300 hover:text-ink data-[on=true]:text-ink sm:py-1.5"
              >
                <span className="text-[16px] font-medium">{p.title}</span>
                <span aria-hidden className="ml-auto block h-[3px] w-0 bg-accent-hi transition-[width] duration-300 group-data-[on=true]:w-5" />
              </button>
            </li>
          ))}
        </ol>
        <ol className="mt-3 grid max-w-[440px] border-t border-line pt-3">
          {group.items.map((p, j) => (
            <li key={p.slug} data-step={j} className="col-start-1 row-start-1" style={{ opacity: j === 0 ? 1 : 0 }}>
              <p className="text-[14.5px] leading-relaxed text-ink-2">
                {p.summary}
                {p.outcome ? <span className="text-accent-hi"> {p.outcome}.</span> : null}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                {p.dive?.length ? (
                  <Link href={`/work/${p.slug}`} className="text-link text-[14.5px]">
                    Step by step
                    <ArrowRight className="size-3.5" />
                  </Link>
                ) : null}
                {p.game ? <PlayButton game={p.game} className="text-[14.5px]" /> : null}
              </div>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  if (beat.slug === "eras") {
    return (
      <section {...common} aria-label="Timeline" className={place}>
        <h2 className={heading}>Timeline</h2>
        <ol className="mt-5 max-w-[400px] border-t border-line pt-2">
          {eras.map((e, j) => (
            <li key={e.id}>
              <button
                type="button"
                data-dot
                data-on={j === 0}
                onClick={() => onSeek(j)}
                className="group flex w-full items-center gap-4 py-1 text-left text-muted transition-colors duration-300 hover:text-ink data-[on=true]:text-ink sm:py-1.5"
              >
                <span className="w-[104px] shrink-0 font-mono text-[11px] uppercase tracking-[0.06em]">{e.years}</span>
                <span className="text-[15px] font-medium">{e.title}</span>
                <span aria-hidden className="ml-auto block h-[3px] w-0 bg-accent-hi transition-[width] duration-300 group-data-[on=true]:w-5" />
              </button>
            </li>
          ))}
        </ol>
        <ol className="mt-3 grid max-w-[400px] border-t border-line pt-3">
          {eras.map((e, j) => (
            <li key={e.id} data-step={j} className="col-start-1 row-start-1 min-h-[72px] text-[14.5px] leading-relaxed text-ink-2" style={{ opacity: j === 0 ? 1 : 0 }}>
              {e.redacted ? <Redacted text={e.body} active className="text-[13px] text-ink-2" /> : e.body}
              {e.id === "dao" ? (
                <div className="mt-1.5">
                  <PlayButton game="sarcophagus" className="text-[14.5px]" />
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    );
  }

  if (beat.slug === "about") {
    const caps = [
      { title: "What I work with", text: stack.flatMap((r) => r.items).join(", ") },
      ...offClock.map((o) => ({ title: o.title, text: `Outside work · ${o.status}` })),
    ];
    return (
      <section {...common} aria-label="About" className={place}>
        <h2 className={heading}>About</h2>
        <p className="mt-4 max-w-[480px] text-[15px] leading-relaxed text-ink-2 sm:text-[16px]">{about}</p>
        <div className="mt-5 max-w-[460px] border-t border-line pt-4">
          <ol className="grid">
            {caps.map((c, j) => (
              <li key={c.title} data-step={j} className="col-start-1 row-start-1" style={{ opacity: j === 0 ? 1 : 0 }}>
                <p className="text-[17px] font-semibold tracking-[-0.015em] text-ink">{c.title}</p>
                <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{c.text}</p>
                {j === caps.length - 1 ? <DjPlayButton /> : null}
              </li>
            ))}
          </ol>
          <Steps n={caps.length} onStep={onStep} />
        </div>
      </section>
    );
  }

  if (beat.slug === "contact") {
    const socials = [
      { ...site.social.github, Icon: GitHubIcon },
      { ...site.social.linkedin, Icon: LinkedInIcon },
      { ...site.social.x, Icon: XIcon },
    ];
    return (
      <section {...common} aria-label="Contact" className={place}>
        <h2 className="font-display text-[clamp(44px,6vw,76px)] leading-[0.98] tracking-[-0.02em] text-ink">Get in touch</h2>
        <p className="mt-4 max-w-[440px] text-[16px] leading-relaxed text-ink-2">Email is the fastest way to reach me.</p>
        <div className="mt-6 flex max-w-[520px] flex-wrap items-center gap-3">
          <a
            href={`mailto:${site.email}`}
            className="px-frame px-sm inline-flex h-11 items-center gap-2 bg-ink px-5 text-[14.5px] font-medium text-bg [--frame:transparent] transition-colors hover:bg-accent-hi"
          >
            Email me
            <ArrowUpRight className="size-3.5" />
          </a>
          <CopyEmail email={site.email} className="max-w-full" />
        </div>
        <ul className="mt-6 flex max-w-[560px] flex-wrap gap-2">
          {socials.map(({ label, handle, href, Icon }) => (
            <li key={label}>
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="glass px-frame px-sm inline-flex h-10 items-center gap-2.5 px-4 text-ink-2 transition-colors [--frame:var(--color-line-2)] hover:text-ink"
              >
                <Icon className="size-[15px]" />
                <span className="sr-only">{label}: </span>
                <span className="font-mono text-[11px]">{handle}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const p = bySlug(beat.slug);
  const steps = p.dive ?? [];
  return (
    <article {...common} aria-labelledby={`${p.slug}-title`} className="page-x absolute inset-x-0 bottom-[7vh] sm:bottom-[10vh]">
      <p className="label">{p.label}</p>
      <h2 id={`${p.slug}-title`} className="mt-3 font-display text-[clamp(36px,5.4vw,62px)] leading-[1] tracking-[-0.02em] text-ink">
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
            <span className="label ml-1 hidden sm:inline">Swipe or ← → to step</span>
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
      className="glass px-frame px-sm grid size-9 place-items-center text-ink-2 transition-colors [--frame:var(--color-line-2)] hover:text-ink hover:[--frame:var(--color-ink-2)]"
    >
      <ArrowRight className={dir > 0 ? "size-3.5" : "size-3.5 rotate-180"} />
    </button>
  );
}

function Steps({ n, onStep }: { n: number; onStep: (dir: 1 | -1) => void }) {
  return (
    <div className="mt-4 flex items-center gap-3">
      <StepButton dir={-1} onStep={onStep} />
      <span aria-hidden className="flex items-center gap-1.5">
        {Array.from({ length: n }, (_, j) => (
          <span
            key={j}
            data-dot
            data-on={j === 0}
            className="block h-[3px] w-2 bg-line-2 transition-[width,background-color] duration-300 data-[on=true]:w-5 data-[on=true]:bg-ink"
          />
        ))}
      </span>
      <StepButton dir={1} onStep={onStep} />
    </div>
  );
}
