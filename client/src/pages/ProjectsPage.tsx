// ---------------------------------------------------------------------------
// pages/ProjectsPage.tsx - links to EstenLab's other deployed websites and apps.
//
// The list lives in shared/site.ts (`projects`). Each card shows a simple
// icon, and the whole card opens the project (or its GitHub repo) in a new
// tab. Only https addresses are shown (secure links only). Until
// the first project is added, a calm "coming soon" message is shown and the
// page stays out of search engines.
// ---------------------------------------------------------------------------

import { Link } from "react-router-dom";
import { pageMeta } from "../../../shared/seo";
import { site, type ProjectIcon } from "../../../shared/site";
import { EmptyState, PageIntro } from "../components/Library";
import { useMeta } from "../lib/useMeta";

// Secure links only: anything that is not a plain https address is skipped.
const projects = site.projects.filter((project) => {
  try {
    return new URL(project.url).protocol === "https:";
  } catch {
    return false;
  }
});

// Simple line icons, in the theme's accent colour.
const ICONS: Record<ProjectIcon, React.JSX.Element> = {
  // Stations joined by a line.
  route: (
    <>
      <path d="M5 18c0-5 4-5 7-6s7-1 7-6" />
      <circle cx="5" cy="18" fill="currentColor" r="2.2" />
      <circle cx="12" cy="12" fill="var(--surface)" r="2.2" />
      <circle cx="19" cy="6" fill="currentColor" r="2.2" />
    </>
  ),
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" />,
  shield: <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />,
  web: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" />
    </>
  ),
};

// "View code on GitHub" for a repo, "Open project" for anything else.
const action = (url: string) => (new URL(url).hostname === "github.com" ? "View code on GitHub" : "Open project");

const meta = pageMeta("projects", "/projects", { noindex: projects.length === 0 });

export function ProjectsPage() {
  useMeta(meta);

  return (
    <div className="wrap">
      <PageIntro kicker="Projects" title="Our projects" lede="Websites, apps and tools we have built and deployed." />
      {projects.length ? (
        <ul className="project-grid">
          {projects.map((project) => (
            <li key={project.url}>
              <a className="project-card" href={project.url} target="_blank" rel="noopener noreferrer">
                <span aria-hidden="true" className="project-card__icon">
                  <svg fill="none" focusable="false" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
                    {ICONS[project.icon]}
                  </svg>
                </span>
                <span className="project-card__kind">{project.kind}</span>
                <h2 className="project-card__name">{project.name}</h2>
                <p className="project-card__desc">{project.description}</p>
                <span className="project-card__go">{action(project.url)} ↗</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          message="Our deployed projects will be listed here soon."
          action={
            <Link className="btn btn--small" to="/research">
              Browse the research library
            </Link>
          }
        />
      )}
    </div>
  );
}
