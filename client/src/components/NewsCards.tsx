// ---------------------------------------------------------------------------
// components/NewsCards.tsx - the headline card (Home and the News desks).
//
// Every headline opens the publisher's own article in a new tab
// (rel="noopener noreferrer"). Titles are plain text - React never renders
// them as HTML. The picture is OUR verified copy. Only stories with one are
// shown at all; if it fails to load, that card is left out (never a stock
// photo or a placeholder).
// ---------------------------------------------------------------------------

import { useState } from "react";
import { age, fullDateTime } from "../lib/format";
import type { Story } from "../lib/types";

function Published({ story, className }: { story: Story; className: string }) {
  return (
    <time className={className} dateTime={story.publishedAt} title={fullDateTime(story.publishedAt)}>
      {age(story.publishedAt)}
    </time>
  );
}

// How soon a card's picture loads:
//   "first"  now, before anything else (the cards you see first)
//   "early"  now, but after everything visible (a hidden desk, so it is
//            ready the moment you switch to it)
//   "lazy"   when it is about to scroll into view (the default)
//   "later"  not yet: the card keeps its picture's space empty for now
export type PhotoLoad = "first" | "early" | "lazy" | "later";

// Explicit width/height reserve the space, so the layout never jumps.
function Photo({ story, onFail, load }: { story: Story; onFail: () => void; load: PhotoLoad }) {
  if (load === "later") return null;
  const now = load === "first" || load === "early";
  return (
    <img
      src={story.image!}
      alt=""
      width={1200}
      height={675}
      loading={now ? "eager" : "lazy"}
      fetchPriority={load === "first" ? "high" : load === "early" ? "low" : "auto"}
      // Pictures fetched ahead are drawn complete in the first frame.
      decoding={now ? "sync" : "async"}
      referrerPolicy="no-referrer"
      onError={onFail}
    />
  );
}

// A headline card: picture on top, then the title, publisher and age. Used
// in a 3/2/1-column grid on Home and on every News desk. `showRegion` adds a
// "Kenya" tag (for desks that mix Kenyan and world stories).
export function NewsCard({
  story,
  listId,
  index,
  showRegion = false,
  load = "lazy",
  onFail,
}: {
  story: Story;
  listId: string;
  index: number;
  showRegion?: boolean;
  load?: PhotoLoad;
  onFail?: () => void; // the photo failed to load (this card is then left out)
}) {
  const [failed, setFailed] = useState(false);
  const titleId = `${listId}-story-${index}`;
  // No photo, or it failed to load: the card is left out altogether.
  if (!story.image || failed) return null;
  return (
    <li className="home-news-card">
      <a
        className="home-news-card__link"
        href={story.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-labelledby={titleId}
      >
        <span className="home-news-card__media" data-image-state="ready" aria-hidden="true">
          <Photo
            story={story}
            onFail={() => {
              setFailed(true);
              onFail?.();
            }}
            load={load}
          />
        </span>
        <div className="home-news-card__body">
          <h3 className="home-news-card__title" id={titleId}>
            {story.title}
          </h3>
          <p className="home-news-card__meta">
            <span className="home-news-card__source">{story.source}</span>
            <Published story={story} className="home-news-card__time" />
            {showRegion && story.region === "Kenya" && <span className="kenya-label">Kenya</span>}
          </p>
        </div>
      </a>
    </li>
  );
}
