// ---------------------------------------------------------------------------
// pages/HomePage.tsx - v1's index.html, in v1's order:
//   1. the lead: heading, short introduction, two buttons, photo
//   2. "Where to start": the research library (four category photos) and
//      the news desk (the photo of a current headline)
//   3. Cybersecurity News Engine: 6 world headlines, Cyber/Tech alternating
//   4. Kenyan Updates: 6 Kenyan headlines
//   5. About us (links to Contact, where the full "About EstenLab" lives)
// ---------------------------------------------------------------------------

import { useState } from "react";
import { Link } from "react-router-dom";
import { pageMeta } from "../../../shared/seo";
import { newsRules, site } from "../../../shared/site";
import { NewsArt } from "../components/CategoryArt";
import { NewsCard } from "../components/NewsCards";
import { useMeta } from "../lib/useMeta";
import type { Story } from "../lib/types";
import { useNews } from "../news/useNews";

const meta = pageMeta("home", "/");

// The library card's picture: four of the category photos (small versions).
const LIBRARY_PHOTOS = ["digital-forensics", "threat-analysis", "incident-response", "cybersecurity-analysis"];

// The news card's picture: a current headline's photo (our verified copy),
// or the drawing while the news loads or if the photo fails.
function NewsDoorPicture({ image }: { image: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!image || failed === image) return <NewsArt />;
  return (
    <img
      className="door__photo"
      src={image}
      alt=""
      width={1200}
      height={525}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(image)}
    />
  );
}

// Each band always shows newsRules.homeItems (6) cards. A few spare stories
// are chosen with them: if a card's photo fails to load, the next spare
// takes its place, so a band never shows fewer than 6 while stories exist.
const SPARES = 4;

function NewsGrid({ id, label, stories, status }: { id: string; label: string; stories: Story[]; status: string }) {
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const shown = stories.filter((story) => !failed.has(story.id)).slice(0, newsRules.homeItems);
  return (
    <ul aria-label={label} className="home-news-grid" id={id}>
      {shown.map((story, index) => (
        <NewsCard
          key={story.id}
          story={story}
          listId={id}
          index={index}
          onFail={() => setFailed((current) => new Set(current).add(story.id))}
        />
      ))}
      {!shown.length && (
        <li className="home-news-grid__message">
          <p>{status === "loading" || status === "idle" ? "Loading headlines…" : "Headlines are temporarily unavailable. Please check back later."}</p>
        </li>
      )}
    </ul>
  );
}

export function HomePage() {
  useMeta(meta);
  const news = useNews();

  const band = newsRules.homeItems + SPARES;
  const world = news.choose("home-global", news.pool.filter((story) => story.region !== "Kenya"), band);
  const kenya = news.choose("home-kenya", news.pool.filter((story) => story.region === "Kenya"), band);
  // A pictured headline that is not already in the cards below.
  const inBands = new Set([...world, ...kenya].map((story) => story.id));
  const doorStory = news.pool.find((story) => story.image && !inBands.has(story.id)) ?? world.find((story) => story.image);

  return (
    <div className="wrap">
      {/* 1. Who we are */}
      <section aria-labelledby="lead-title" className="home-lead">
        <div className="home-lead__text">
          <h1 id="lead-title">Know your risks before someone else finds them...</h1>
          <p className="home-lead__lede">
            {site.name} is a cybersecurity research and consulting firm focused on uncovering digital threats and
            helping people understand the risks they face online. We test systems, investigate incidents, and write
            clear, practical reports that anyone can act on. We also publish our research and run the Cybersecurity
            News Engine to keep you informed about the threats shaping our digital world.
          </p>
          <div className="home-lead__actions">
            <Link className="btn btn--solid" to="/research">
              See our latest work
            </Link>
            <Link className="btn" to="/contact">
              Contact us
            </Link>
          </div>
        </div>
        <figure className="home-lead__photo">
          <picture>
            {/* Phones do not show this photo (layout.css), so they get a
                1-pixel stand-in and never download it. */}
            <source media="(max-width: 760px)" srcSet="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
            <source
              type="image/webp"
              srcSet="/assets/practice/security-architecture-medium.webp 640w, /assets/practice/security-architecture.webp 960w"
              sizes="(max-width: 1100px) 45vw, 480px"
            />
            <img
              src="/assets/practice/security-architecture.jpg"
              alt="A security analyst with a tablet in a server room."
              width={960}
              height={641}
              decoding="async"
              fetchPriority="high"
            />
          </picture>
        </figure>
      </section>

      {/* 2. Where to start */}
      <section aria-labelledby="doors-title" className="section">
        <div className="section__head">
          <h2 id="doors-title">Where to start</h2>
        </div>
        <ul className="doors doors--art">
          <li>
            <Link className="door door--art" to="/research">
              {/* Four of the research categories' photos. */}
              <span className="door__art door__mosaic">
                {LIBRARY_PHOTOS.map((name) => (
                  <img
                    key={name}
                    src={`/assets/practice/${name}-small.webp`}
                    alt=""
                    width={320}
                    height={214}
                    loading="lazy"
                    decoding="async"
                  />
                ))}
              </span>
              <span className="door__body">
                <span className="door__title">The research library</span>
                <span className="door__desc">
                  Network security and labs, vulnerability assessment, digital forensics, incident response and more:
                  practical reports you can read right here.
                </span>
                <span className="door__go">Browse the library →</span>
              </span>
            </Link>
          </li>
          <li>
            <Link className="door door--art" to="/news">
              <span className="door__art">
                <NewsDoorPicture image={doorStory?.image ?? null} />
              </span>
              <span className="door__body">
                <span className="door__title">The news desk</span>
                <span className="door__desc">
                  A fresh mix of recent cybersecurity and technology headlines, ready when you open the page.
                </span>
                <span className="door__go">Open the wire →</span>
              </span>
            </Link>
          </li>
        </ul>
      </section>

      {/* 3. World headlines */}
      <section aria-labelledby="wire-title" className="section">
        <div className="section__head">
          <h2 id="wire-title">Cybersecurity News Engine</h2>
        </div>
        <NewsGrid id="home-wire-cards" label="Cybersecurity News Engine" stories={world} status={news.status} />
        <p className="svc-more">
          <Link className="btn btn--solid" to="/news">
            View the News Engine →
          </Link>
        </p>
      </section>

      {/* 4. Kenyan headlines */}
      <section aria-labelledby="kenya-news-title" className="section kenya-news">
        <div className="section__head">
          <h2 id="kenya-news-title">Kenyan Updates</h2>
        </div>
        <NewsGrid id="home-kenya-cards" label="Kenyan Updates" stories={kenya} status={news.status} />
        <p className="svc-more">
          <Link className="btn btn--solid" to="/news?desk=kenya">
            Explore Kenyan Updates →
          </Link>
        </p>
      </section>

      {/* 5. About us */}
      <section aria-labelledby="about-title" className="section">
        <div className="section__head">
          <h2 id="about-title">About us</h2>
          <Link className="more" to="/contact">
            More about us →
          </Link>
        </div>
        <div className="home-about">
          <p>
            Behind every screen is someone with something worth protecting. A business built over years, a private
            conversation, a community’s trust.
          </p>
          <p>
            That is what drives our work. We ask the difficult questions, follow the evidence and turn uncertainty into
            clearer decisions, because security should give people confidence, not another reason to feel overwhelmed.
          </p>
        </div>
      </section>
    </div>
  );
}
