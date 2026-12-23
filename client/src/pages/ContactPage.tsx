// ---------------------------------------------------------------------------
// pages/ContactPage.tsx - how to reach EstenLab, and who EstenLab is.
//
// The contact channels come first, as round icon buttons (email, WhatsApp,
// GitHub, Fiverr), then a "Hire us on Fiverr" button. Below them, "About EstenLab": our work and the text-only other
// areas of expertise (moved here from v1's About page). A contact value that
// is not set is not shown.
//
// The buttons themselves (and their safety rules) are in
// components/ContactButtons.tsx.
// ---------------------------------------------------------------------------

import { pageMeta } from "../../../shared/seo";
import { site } from "../../../shared/site";
import { ContactButtons } from "../components/ContactButtons";
import { PageIntro } from "../components/Library";
import { useMeta } from "../lib/useMeta";

const meta = pageMeta("contact", "/contact");

export function ContactPage() {
  useMeta(meta);

  return (
    <div className="wrap">
      <PageIntro
        kicker="Contact"
        title={`Get in touch with ${site.name}`}
        lede="Questions about our research, an assessment or a project? Write to us and we will reply."
      />

      <ContactButtons hire />

      <section className="section" aria-labelledby="about-title">
        <div className="section__head">
          <h2 id="about-title">About {site.name}</h2>
        </div>
        <div className="about-grid">
          <section aria-labelledby="about-work" className="about-card">
            <h3 id="about-work">Our work</h3>
            <p>{site.ourWork}</p>
          </section>
          <section aria-labelledby="about-practice" className="about-card">
            <h3 id="about-practice">Other areas of expertise</h3>
            <ul className="practice-list" data-practice-list="">
              {site.otherExpertise.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        </div>
      </section>
    </div>
  );
}
