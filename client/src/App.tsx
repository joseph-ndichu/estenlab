// ---------------------------------------------------------------------------
// App.tsx - v1's page frame and the list of pages.
//
// Every page has v1's frame: the skip link, the sticky masthead, the page
// itself in <main id="main">, and the dark colophon. Adding a page = one
// <Route> line here (and, for search engines, one case in
// server/src/seo/render.ts).
// ---------------------------------------------------------------------------

import { Component, lazy, Suspense, useEffect, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { SiteFooter } from "./components/SiteFooter";
import { ChristmasShower } from "./festive/ChristmasShower";
import { SiteHeader } from "./components/SiteHeader";
import { CategoryPage } from "./pages/CategoryPage";
import { ArticlePage } from "./pages/ArticlePage";
import { ArticlesPage } from "./pages/ArticlesPage";
import { ContactPage } from "./pages/ContactPage";
import { HomePage } from "./pages/HomePage";
import { NewsPage } from "./pages/NewsPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { ReportPage } from "./pages/ReportPage";
import { ResearchPage } from "./pages/ResearchPage";
import { isShown } from "./lib/drafts";

// The admin page loads only when someone opens /admin.
const AdminPage = lazy(() => import("./admin/AdminPage"));

// Draft pages (shared/site.ts draftPages) have no route on the live site,
// so their code (a separate file) is never loaded there.
const GamesPage = isShown("games")
  ? lazy(() => import("./games/GamesPage").then((module) => ({ default: module.GamesPage })))
  : null;
const LabPage = isShown("lab")
  ? lazy(() => import("./lab/LabPage").then((module) => ({ default: module.LabPage })))
  : null;
const loading = <div className="wrap"><p className="empty">Loading…</p></div>;

// Which menu item is "current" (v1's data-page).
function sectionOf(pathname: string): string {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/research") || pathname.startsWith("/reports")) return "research";
  if (pathname.startsWith("/articles")) return "articles";
  if (pathname.startsWith("/news")) return "news";
  if (pathname.startsWith("/games")) return "games";
  if (pathname.startsWith("/lab")) return "lab";
  if (pathname.startsWith("/projects")) return "projects";
  if (pathname.startsWith("/contact")) return "contact";
  return "";
}

// A broken page must not blank the whole site: the frame stays, and the
// visitor gets a short message. Nothing technical is shown.
class PageErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(previous: { resetKey: string }) {
    if (previous.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="wrap">
        <div className="missing-panel" role="alert">
          <h1>This page could not be shown</h1>
          <p>Something went wrong while loading it. Please reload the page or try again later.</p>
          <a className="btn" href="/">
            Go to the home page
          </a>
        </div>
      </div>
    );
  }
}

export function App() {
  const { pathname, hash } = useLocation();

  // A new page starts at the top, as a normal website does (unless the
  // address points at a section, e.g. #about-title).
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <SiteHeader page={sectionOf(pathname)} />
      <main id="main" tabIndex={-1}>
        <PageErrorBoundary resetKey={pathname}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/research" element={<ResearchPage />} />
            <Route path="/research/:slug" element={<CategoryPage />} />
            <Route path="/reports/:slug" element={<ReportPage />} />
            <Route path="/articles" element={<ArticlesPage />} />
            <Route path="/articles/:slug" element={<ArticlePage />} />
            <Route path="/news" element={<NewsPage />} />
            {GamesPage && <Route path="/games" element={<Suspense fallback={loading}><GamesPage /></Suspense>} />}
            {LabPage && <Route path="/lab" element={<Suspense fallback={loading}><LabPage /></Suspense>} />}
            <Route
              path="/admin"
              element={
                <Suspense fallback={<div className="wrap"><p className="empty">Loading…</p></div>}>
                  <AdminPage />
                </Suspense>
              }
            />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            {/* The old About page's content now lives on Contact. */}
            <Route path="/about" element={<Navigate to="/contact" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </PageErrorBoundary>
      </main>
      <SiteFooter />
      {/* Once a day in the Christmas season (festive/season.ts). */}
      <ChristmasShower />
    </>
  );
}
