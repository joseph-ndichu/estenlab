// ---------------------------------------------------------------------------
// components/SiteFooter.tsx - the dark footer, compact.
//
//   [brand + one line about us + contact buttons] [Explore] [Research areas]
//   ------------------------------------------------------------------------
//   © year EstenLab · All rights reserved                        Back to top ↑
//
// The research areas come from the database, so the list fills itself in;
// they sit in two short columns instead of one long one.
// ---------------------------------------------------------------------------

import { Link } from "react-router-dom";
import { site } from "../../../shared/site";
import { paths } from "../lib/format";
import { useCategories } from "../lib/useCategories";
import { ContactButtons } from "./ContactButtons";
import { BrandMark } from "./Icons";
import { isShown } from "../lib/drafts";

// Draft pages (shared/site.ts) are left out on the live site.
const explore = [
  { to: "/research", label: "Research library" },
  { to: "/news", label: "News wire" },
  { to: "/articles", label: "Articles" },
  { to: "/games", label: "Games", key: "games" },
  { to: "/lab", label: "Security Lab", key: "lab" },
  { to: "/projects", label: "Projects" },
  { to: "/contact", label: "Contact" },
].filter((item) => !item.key || isShown(item.key));

function toTop() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
}

export function SiteFooter() {
  const categories = useCategories();

  return (
    <footer className="colophon">
      <div className="colophon__inner">
        <div className="colophon__about">
          {/* Goes Home; on Home itself it scrolls back to the top. */}
          <Link className="brand" to="/" onClick={() => window.location.pathname === "/" && toTop()}>
            <span aria-hidden="true" className="brand__mark">
              <BrandMark size={26} />
            </span>
            <span className="brand__text">
              <span className="brand__title">{site.name}</span>
              <span className="brand__sub">{site.shortTagline}</span>
            </span>
          </Link>
          <p className="colophon__line">
            Independent cybersecurity research, news and hands-on tools, made for everyone.
          </p>
          <ContactButtons className="colophon__contact" />
        </div>

        <nav aria-label="Explore" className="colophon__explore">
          <h2>Explore</h2>
          <ul>
            {explore.map((item) => (
              <li key={item.to}>
                <Link to={item.to}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Research areas" className="colophon__areas">
          <h2>Research areas</h2>
          <ul data-footer-categories="">
            {categories.map((category) => (
              <li key={category.id}>
                <Link to={paths.category(category.slug)}>{category.name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="colophon__bar">
        <p>
          © {new Date().getFullYear()} {site.name} · All rights reserved.
        </p>
        <button className="colophon__top" type="button" onClick={toTop}>
          Back to top <span aria-hidden="true">↑</span>
        </button>
      </div>
    </footer>
  );
}
