"use client";

import { useEffect, useRef, useState } from "react";

import { useDjOn } from "@/components/site/DjMode";
import { bands } from "@/lib/dj";
import { sections } from "@/lib/data";
import { cn } from "@/lib/utils";

/**
 * Wayfinding for a one-page site, in place of a menu bar: a numbered list of sections on
 * the right edge, each with a hairline that lights and lengthens for the current one.
 * Names show wherever there is room for them, and on hover everywhere else. Hidden on
 * small screens, where scrolling is the navigation. In DJ mode the hairlines turn into a
 * level meter.
 */
export function SectionRail() {
  const [active, setActive] = useState<string>(sections[0].href);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const dj = useDjOn();

  useEffect(() => {
    const els = sections
      .map((s) => document.getElementById(s.href.slice(1)))
      .filter((el): el is HTMLElement => el !== null);
    const visible = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
        const current = els.find((el) => visible.get(el.id));
        if (current) setActive(`#${current.id}`);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Level meter: top bar is the highs, bottom bar the bass. Styles are set directly
  // each frame and cleared afterwards, so the normal classes take over again.
  useEffect(() => {
    if (!dj || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = bars.current;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 50) return;
      last = now;
      const level = bands(els.length).reverse();
      els.forEach((el, i) => {
        if (!el) return;
        const v = level[i];
        el.style.width = `${10 + Math.round(v * 6) * 4}px`;
        el.style.backgroundColor = v > 0.8 ? "var(--color-warm)" : "var(--color-accent)";
      });
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      els.forEach((el) => el?.removeAttribute("style"));
    };
  }, [dj]);

  return (
    <nav
      aria-label="Sections"
      className="group/rail fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 md:block lg:right-5"
    >
      <ol className="flex flex-col items-end gap-1">
        {sections.map((s, i) => {
          const on = active === s.href;
          // Names fit beside the page column on wide screens, and over the 3D world on any.
          const roomy = active === "#top" || active === "#work";
          return (
            <li key={s.href}>
              <a
                href={s.href}
                aria-current={on ? "true" : undefined}
                className="group/item flex items-center justify-end gap-2.5 py-1.5 pl-3 focus-visible:outline-offset-2"
              >
                <span
                  className={cn(
                    "flex items-baseline gap-2 font-mono text-[11px] uppercase tracking-[0.1em] [text-shadow:0_1px_10px_var(--color-bg)]",
                    "transition-[opacity,transform,color] duration-300 ease-soft",
                    on ? "text-ink" : "text-muted group-hover/item:text-ink",
                    // Otherwise the names wait for a hover, so they never sit on top of the page.
                    !(on && roomy) &&
                      "translate-x-1 opacity-0 group-hover/rail:translate-x-0 group-hover/rail:opacity-100 group-focus-within/rail:translate-x-0 group-focus-within/rail:opacity-100 min-[1440px]:translate-x-0 min-[1440px]:opacity-100",
                    roomy && "lg:translate-x-0 lg:opacity-100",
                  )}
                >
                  <span className={cn("tabular-nums", on && "text-accent-hi")}>{String(i + 1).padStart(2, "0")}</span>
                  {s.label}
                </span>
                <span
                  ref={(el) => {
                    bars.current[i] = el;
                  }}
                  aria-hidden
                  className={cn(
                    "block h-[2px]",
                    dj ? "transition-none" : "transition-[width,background-color,box-shadow] duration-500 ease-soft",
                    on
                      ? "w-7 bg-accent-hi shadow-[0_0_12px_var(--color-accent)]"
                      : "w-4 bg-faint group-hover/item:w-6 group-hover/item:bg-ink-2",
                  )}
                />
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
