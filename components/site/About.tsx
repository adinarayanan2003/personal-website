import { PixelScene } from "@/components/pixel/PixelScene";
import { DjPlayButton } from "@/components/site/DjMode";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { about, offClock, stack } from "@/lib/data";
import { joinWords } from "@/lib/utils";

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="page-x pt-24 sm:pt-32">
      <SectionHeading id="about-title" title="About" />

      <div className="mt-10 grid gap-14 sm:mt-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-20">
        <Reveal>
          <p className="text-[22px] leading-[1.45] tracking-[-0.015em] text-ink sm:text-[26px]">{about}</p>
        </Reveal>

        <Reveal delay={80}>
          <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">What I work with</h3>
          <dl className="mt-5 border-t border-line">
            {stack.map((row) => (
              <div
                key={row.group}
                className="grid gap-1 border-b border-line py-4 sm:grid-cols-[112px_minmax(0,1fr)] sm:gap-6"
              >
                <dt className="text-[14px] text-muted">{row.group}</dt>
                <dd className="text-[15px] leading-relaxed text-ink-2">{joinWords(row.items)}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>

      <Reveal className="mt-16 sm:mt-24">
        <h3 className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-[30px]">
          Outside work
        </h3>

        <ul className="mt-8 grid gap-3 md:grid-cols-3">
          {offClock.map((item) => (
            <li key={item.id} className="px-frame flex flex-col overflow-hidden bg-panel">
              <div className="relative aspect-[4/3] border-b border-line">
                <PixelScene name={item.scene} label={item.sceneLabel} cell={3} className="absolute inset-0" />
              </div>
              <div className="flex flex-1 flex-col p-5 sm:p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <h4 className="text-[18px] font-semibold tracking-[-0.015em] text-ink">{item.title}</h4>
                  <span className="label text-[10.5px]">{item.status}</span>
                </div>
                {item.id === "dj" ? (
                  <DjPlayButton />
                ) : item.hint ? (
                  <p className="label mt-auto hidden pt-5 text-[10.5px] text-faint [@media(hover:hover)]:block">
                    {item.hint}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
