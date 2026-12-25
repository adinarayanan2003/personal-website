import { About } from "@/components/site/About";
import { Contact } from "@/components/site/Contact";
import { ErasSection } from "@/components/site/ErasSection";
import { Footer } from "@/components/site/Footer";
import { Hero } from "@/components/site/Hero";
import { SectionRail } from "@/components/site/SectionRail";
import { AlsoBuiltSection, WorkGridSection } from "@/components/site/Work";
import { World } from "@/components/world/World";
import { site } from "@/lib/data";

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.fullName,
  alternateName: site.name,
  url: site.url,
  email: `mailto:${site.email}`,
  jobTitle: "Founder",
  alumniOf: { "@type": "CollegeOrUniversity", name: "National Institute of Technology Calicut" },
  address: { "@type": "PostalAddress", addressLocality: "Bengaluru", addressCountry: "IN" },
  sameAs: Object.values(site.social).map((s) => s.href),
};

export default function Home() {
  return (
    <>
      <main id="main">
        {/* The whole page as one flight; the flat sections stand in without WebGL. */}
        <World
          fallback={
            <>
              <Hero />
              <WorkGridSection />
              <AlsoBuiltSection />
              <ErasSection />
              <About />
              <Contact />
            </>
          }
        />
      </main>
      <Footer />
      <SectionRail />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
