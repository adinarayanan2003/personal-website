import { AlsoBuilt } from "@/components/site/AlsoBuilt";
import { WorkGrid } from "@/components/site/WorkGrid";
import { moreProjects, projects } from "@/lib/data";

/** The main projects as a flat grid: what the homepage shows when the 3D world can't run. */
export function WorkGridSection() {
  return (
    <section id="work" aria-labelledby="work-title" className="page-x pt-16 sm:pt-24">
      <h2 id="work-title" className="sr-only">
        Work
      </h2>
      <WorkGrid projects={projects} />
    </section>
  );
}

/** The smaller builds, after the flight through the main ones. */
export function AlsoBuiltSection() {
  return (
    <section aria-label="Also built" className="page-x pt-24 sm:pt-32">
      <AlsoBuilt items={moreProjects} />
    </section>
  );
}
