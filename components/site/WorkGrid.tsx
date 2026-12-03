import Link from "next/link";

import { PixelScene } from "@/components/pixel/PixelScene";
import { PlayButton } from "@/components/site/GameWindow";
import { ArrowRight, ArrowUpRight } from "@/components/ui/icons";
import type { Project } from "@/lib/data";
import { cn, joinWords } from "@/lib/utils";

/**
 * Main projects, two to a row from lg up: diagram on top, copy underneath.
 * An odd one left over at the end spans the row, with the diagram beside the copy.
 */
export function WorkGrid({ projects }: { projects: Project[] }) {
  return (
    <ol className="grid gap-5 lg:grid-cols-2">
      {projects.map((project, i) => {
        const wide = projects.length % 2 === 1 && i === projects.length - 1;

        return (
          <li key={project.slug} className={cn(wide && "lg:col-span-2")}>
            <article
              aria-labelledby={`${project.slug}-title`}
              className={cn(
                "px-frame px-lg flex h-full flex-col overflow-hidden bg-panel",
                // The split sits where the gap between the cards above does (half the 20px gap).
                wide && "lg:grid lg:grid-cols-[calc(50%-10px)_minmax(0,1fr)]",
              )}
            >
              <div
                className={cn(
                  "relative aspect-[16/10] border-b border-line",
                  wide && "lg:aspect-auto lg:min-h-[360px] lg:border-b-0 lg:border-r",
                )}
              >
                <PixelScene name={project.scene} label={project.sceneLabel} className="absolute inset-0" />
              </div>

              <div className="flex flex-1 flex-col p-6 sm:p-8">
                <p className="label">{project.label}</p>

                <h3
                  id={`${project.slug}-title`}
                  className="mt-5 text-[26px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[30px]"
                >
                  {project.title}
                </h3>
                <p className="mt-3 text-[15.5px] leading-relaxed text-ink-2">
                  {project.summary}
                  {project.outcome ? <span className="text-accent-hi"> {project.outcome}.</span> : null}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                  {project.dive?.length ? (
                    <Link href={`/work/${project.slug}`} className="text-link text-[14.5px]">
                      Step by step
                      <ArrowRight className="size-3.5" />
                    </Link>
                  ) : null}
                  {project.game ? <PlayButton game={project.game} className="text-[14.5px]" /> : null}
                  {project.href ? (
                    <a href={project.href} target="_blank" rel="noreferrer" className="text-link text-[14.5px]">
                      Visit {new URL(project.href).hostname.replace(/^www\./, "")}
                      <ArrowUpRight className="up-right size-3.5" />
                    </a>
                  ) : null}
                </div>

                <div className="mt-auto space-y-2 pt-7 text-[13.5px] leading-relaxed">
                  <p className="text-faint">
                    Built with <span className="text-ink-2">{joinWords(project.tech)}</span>.
                  </p>
                  {project.hint ? (
                    <p className="label hidden items-center gap-2 text-[10.5px] text-faint [@media(hover:hover)]:flex">
                      <PointerIcon />
                      {project.hint}
                    </p>
                  ) : null}
                </div>
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}

function PointerIcon() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden className="size-3" shapeRendering="crispEdges" fill="currentColor">
      <path d="M1 1h1v1H1zM1 2h2v1H1zM1 3h3v1H1zM1 4h4v1H1zM1 5h5v1H1zM1 6h6v1H1zM1 7h3v1H1zM4 7h1v2H4zM1 8h1v1H1zM5 9h1v2H5z" />
    </svg>
  );
}
