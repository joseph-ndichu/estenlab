// ---------------------------------------------------------------------------
// pages/NotFoundPage.tsx - v1's 404 page. The server also answers these
// addresses with a real 404 status, so search engines drop them.
// ---------------------------------------------------------------------------

import { Link, useLocation } from "react-router-dom";
import { pageMeta } from "../../../shared/seo";
import { PageIntro } from "../components/Library";
import { useMeta } from "../lib/useMeta";

export function NotFoundPage() {
  const { pathname } = useLocation();
  useMeta(pageMeta("notFound", pathname));
  return (
    <div className="wrap">
      <PageIntro kicker="404" title="Page not found" lede="This page may have moved or no longer exists." />
      <section className="empty" aria-label="Find another page">
        <Link className="btn btn--solid" to="/research">
          Browse the research library
        </Link>{" "}
        <Link className="btn" to="/">
          Go to the home page
        </Link>
      </section>
    </div>
  );
}
