// ---------------------------------------------------------------------------
// pages/NewsPage.tsx - v1's news.html: the Cybersecurity News Engine.
//
// Two tabs as an accessible tab list - Global Updates (cyber and tech from
// around the world) and Kenyan Updates - with arrow keys, Home and End, and
// the chosen tab in the address (?desk=kenya) so it can be shared. Old
// ?desk=cyber and ?desk=tech links open Global Updates. Each tab shows this
// visit's mix of headlines (newsRules.deskItems, 30) as picture cards,
// stories with a picture first. Both tabs are rendered at once (only
// the chosen one visible), so switching desks is instant. The visible desk's
// pictures load first; the others follow once the page has loaded. The search button
// narrows by word or publisher (and can find stories outside that mix).
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { pageMeta } from "../../../shared/seo";
import { newsDesks, newsRules, type DeskId } from "../../../shared/site";
import { EmptyState, PageIntro } from "../components/Library";
import { NewsCard } from "../components/NewsCards";
import { SearchToggle } from "../components/SearchToggle";
import { useMeta } from "../lib/useMeta";
import type { Story } from "../lib/types";
import { useNews } from "../news/useNews";

const meta = pageMeta("news", "/news");
const deskIds = newsDesks.map((desk) => desk.id);

function inDesk(story: Story, desk: DeskId): boolean {
  return desk === "kenya" ? story.region === "Kenya" : story.region !== "Kenya";
}

// The tab named in the address. Old links (?desk=cyber, ?desk=tech) open
// Global Updates.
function deskFrom(value: string | null): DeskId {
  return value === "kenya" ? "kenya" : "global";
}

export function NewsPage() {
  useMeta(meta);
  const [params, setParams] = useSearchParams();
  const active = deskFrom(params.get("desk"));
  const [filter, setFilter] = useState("");
  // The desks you are not looking at fetch their pictures only once this
  // page has finished loading, so they never slow down the one you see.
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    let timer = 0;
    const later = () => {
      timer = window.setTimeout(() => setWarm(true), 800);
    };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    return () => {
      window.removeEventListener("load", later);
      window.clearTimeout(timer);
    };
  }, []);
  const tabs = useRef<Partial<Record<DeskId, HTMLButtonElement | null>>>({});
  const news = useNews();

  function selectDesk(desk: DeskId, focus = false) {
    setParams({ desk }, { replace: true });
    if (focus) tabs.current[desk]?.focus();
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = deskIds.indexOf(active);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? deskIds.length - 1
          : (index + (event.key === "ArrowLeft" ? -1 : 1) + deskIds.length) % deskIds.length;
    selectDesk(deskIds[next], true);
  }

  // Every desk's cards are built at once, so switching desks only changes
  // which one is visible: no new pictures to fetch, nothing to wait for.
  const words = filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const views = newsDesks.map((desk) => {
    // This visit's mix first, then the rest of the desk (pictured stories
    // first), so the filter can still find a headline outside the mix (v1).
    const available = news.pool.filter((story) => inDesk(story, desk.id));
    const chosen = news.choose(`desk-${desk.id}`, available, newsRules.deskItems);
    const chosenIds = new Set(chosen.map((story) => story.id));
    const rest = available.filter((story) => !chosenIds.has(story.id));
    const ordered = [...chosen, ...rest.filter((story) => story.image), ...rest.filter((story) => !story.image)];
    const visible = ordered
      .filter((story) => words.every((word) => `${story.title} ${story.source} ${story.region}`.toLowerCase().includes(word)))
      .slice(0, newsRules.deskItems);
    return { desk, ordered, visible };
  });

  const waiting = news.status === "idle" || news.status === "loading";

  return (
    <div className="wrap">
      <PageIntro
        kicker="News Wire"
        title="Cybersecurity News Engine"
        lede="Cybersecurity and technology reporting from Kenya and around the world."
      />
      <section aria-label="Cybersecurity News Engine" className="library">
        <div className="library__bar">
          <div aria-label="News divisions" className="news-tabs" role="tablist">
            {newsDesks.map((desk) => (
              <button
                key={desk.id}
                ref={(element) => {
                  tabs.current[desk.id] = element;
                }}
                aria-controls={`panel-${desk.id}`}
                aria-selected={active === desk.id}
                className={`news-tab${active === desk.id ? " is-active" : ""}`}
                id={`tab-${desk.id}`}
                role="tab"
                tabIndex={active === desk.id ? 0 : -1}
                type="button"
                onClick={() => selectDesk(desk.id)}
                onKeyDown={onTabKey}
              >
                {desk.label}
              </button>
            ))}
          </div>
          <SearchToggle value={filter.trim()} label="Filter the headlines" placeholder="Filter headlines, sources…" onSearch={setFilter} />
        </div>

        <div className="news-panels">
          {views.map(({ desk, ordered, visible }) => {
            const shown = desk.id === active;
            return (
              // The other desks stay rendered underneath, invisible and out of
              // reach (inert), with their pictures already loaded.
              <div
                key={desk.id}
                aria-labelledby={`tab-${desk.id}`}
                className={`news-panel${shown ? "" : " news-panel--away"}`}
                id={`panel-${desk.id}`}
                inert={!shown}
                role="tabpanel"
              >
                {visible.length ? (
                  <ul aria-label={desk.label} className="home-news-grid news-grid" data-news-list={desk.id}>
                    {visible.map((story, index) => (
                      <NewsCard
                        key={story.id}
                        story={story}
                        listId={`desk-${desk.id}`}
                        index={index}
                        showRegion
                        load={shown ? (index < 6 ? "first" : "lazy") : warm ? (index < 9 ? "early" : "lazy") : "later"}
                      />
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    message={
                      waiting
                        ? "Loading headlines…"
                        : words.length && ordered.length
                          ? "No headlines match this filter."
                          : "Headlines are temporarily unavailable. Please check back later."
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
