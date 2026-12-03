import { AlsoBuilt } from "@/components/site/AlsoBuilt";
import { WorkGrid } from "@/components/site/WorkGrid";
import { moreProjects, projects } from "@/lib/data";

export function Work() {
  return (
    <section id="work" aria-labelledby="work-title" className="page-x pt-24 sm:pt-32">
      <h2 id="work-title" className="sr-only">
        Work
      </h2>

      <WorkGrid projects={projects} />
      <AlsoBuilt items={moreProjects} />
    </section>
  );
}
