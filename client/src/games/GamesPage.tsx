// ---------------------------------------------------------------------------
// games/GamesPage.tsx - the Games section (/games), dressed as a little
// blocky game world:
//
//   1. the hero: a pixel sky and grass, the shield mascot, the player's
//      level, XP bar, daily streak and games played
//   2. "Choose your level": one tile per game (best score in stars), plus
//      locked tiles for the games still to come
//   3. the arena: the chosen game
// Motion (Anime.js) lives in motion.ts: tiles pop in, the XP bar fills, a
// right answer bounces, a wrong one shakes, a finished round bursts.
// plus a floating card asking for real scam messages (ScamDrop.tsx).
//
// Three short games that teach one habit each:
//   Spot the Scam      tell a scam message from a genuine one
//   Stronger Password  pick the password that is harder to crack
//   Cipher Wheel       break a simple cipher, and see why real ones hold
//
// The chosen game is in the address (?game=password), so it can be shared.
// Scores, XP and the streak are kept in this browser only (progress.ts): no
// account, nothing sent to the server. To add a game: write its component,
// add it to `games` below and to GameId in progress.ts.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { pageMeta } from "../../../shared/seo";
import { useMeta } from "../lib/useMeta";
import { CipherWheel } from "./CipherWheel";
import { playIntro, useGameMotion } from "./motion";
import { PasswordDuel } from "./PasswordDuel";
import { ScamDrop } from "./ScamDrop";
import { Pixel, type PixelName } from "./PixelArt";
import { playerStats, readProgress, recordPlay, saveProgress, XP_PER_LEVEL, type GameId } from "./progress";
import { SpotTheScam } from "./SpotTheScam";

const meta = pageMeta("games", "/games");

type Game = {
  id: GameId;
  label: string;
  icon: PixelName;
  tag: string;
  about: string;
  outOf: number;
  play: (onFinish: (score: number) => void) => ReactNode;
};

const games: Game[] = [
  {
    id: "scam",
    label: "Spot the Scam",
    icon: "envelope",
    tag: "6 messages",
    about: "Six messages like the ones that reach Kenyan phones and inboxes every day. Which would you trust?",
    outOf: 6,
    play: (onFinish) => <SpotTheScam onFinish={onFinish} />,
  },
  {
    id: "password",
    label: "Stronger Password",
    icon: "key",
    tag: "6 duels",
    about: "Two passwords, one choice. Learn what actually makes a password hard to crack.",
    outOf: 6,
    play: (onFinish) => <PasswordDuel onFinish={onFinish} />,
  },
  {
    id: "cipher",
    label: "Cipher Wheel",
    icon: "padlock",
    tag: "1 secret",
    about: "A piece of security advice is hidden in a secret code. Turn the wheel to read it.",
    outOf: 10,
    play: (onFinish) => <CipherWheel onFinish={onFinish} />,
  },
];

// Placeholders for the games still being built.
const comingSoon = ["Phishing Pond", "Firewall Builder"];

// 0-3 stars from a best score.
function stars(best: number, outOf: number): number {
  if (!best) return 0;
  const share = best / outOf;
  return share >= 1 ? 3 : share >= 0.6 ? 2 : 1;
}

export function GamesPage() {
  useMeta(meta);
  const [params, setParams] = useSearchParams();
  const active = games.find((game) => game.id === params.get("game")) ?? games[0];
  const [progress, setProgress] = useState(readProgress);
  const [round, setRound] = useState(0); // a new value restarts the arena
  const arena = useRef<HTMLElement | null>(null);
  const page = useRef<HTMLDivElement | null>(null);
  const player = playerStats(progress);

  // Anime.js (motion.ts): the opening, and reactions to each answer.
  useEffect(() => {
    if (page.current) playIntro(page.current);
  }, []);
  useGameMotion(arena);

  function select(id: GameId) {
    if (id === active.id) setRound((value) => value + 1);
    else setParams({ game: id }, { replace: true });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    arena.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  function finished(id: GameId, score: number) {
    setProgress((current) => {
      const next = { ...current, [id]: recordPlay(current[id], score) };
      saveProgress(next);
      return next;
    });
  }

  const record = progress[active.id];
  return (
    <div ref={page} className="games">
      {/* 1. The world and the player */}
      <section aria-labelledby="games-title" className="games-hero">
        <div aria-hidden="true" className="games-hero__clouds">
          <span />
          <span />
          <span />
        </div>
        <div className="wrap games-hero__inner">
          <div className="games-hero__text">
            <p className="games-kicker">EstenLab Arcade</p>
            <h1 id="games-title">Security Games</h1>
            <p className="games-hero__lede">
              Level up your cyber skills a few minutes a day. Spot scams, beat weak passwords, crack codes. No account,
              nothing to install.
            </p>
            <button className="block-btn block-btn--go" type="button" onClick={() => select(active.id)}>
              Play now ▶
            </button>
          </div>
          <div className="games-hero__mascot">
            <Pixel name="mascot" size={132} className="mascot" />
          </div>
          <div aria-label="Your progress" className="hud" role="group">
            <p className="hud__level">
              <span className="hud__badge">LV {player.level}</span>
              <span className="hud__rank">{player.rank}</span>
            </p>
            <div className="hud__xp">
              <span className="hud__xp-label">
                <Pixel name="gem" size={14} /> {player.intoLevel} / {XP_PER_LEVEL} XP
              </span>
              <span
                aria-label={`${player.intoLevel} of ${XP_PER_LEVEL} experience points to the next level`}
                aria-valuemax={XP_PER_LEVEL}
                aria-valuemin={0}
                aria-valuenow={player.intoLevel}
                className="xp-bar"
                role="progressbar"
              >
                {Array.from({ length: 10 }, (_, index) => (
                  <span key={index} className={`xp-bar__cell${index < Math.floor(player.intoLevel / 10) ? " is-full" : ""}`} />
                ))}
              </span>
            </div>
            <p className="hud__stats">
              <span>
                <Pixel name="flame" size={14} /> {player.streak} day streak
              </span>
              <span>
                <Pixel name="star" size={14} /> {player.plays} played
              </span>
            </p>
          </div>
        </div>
        <div aria-hidden="true" className="games-ground" />
      </section>

      <div className="wrap">
        {/* 2. Choose a level */}
        <section aria-labelledby="levels-title" className="levels">
          <h2 className="games-heading" id="levels-title">
            Choose your level
          </h2>
          <ul className="level-grid">
            {games.map((game) => {
              const best = progress[game.id].best;
              const earned = stars(best, game.outOf);
              const current = game.id === active.id;
              return (
                <li key={game.id}>
                  <button
                    aria-pressed={current}
                    className={`level-tile${current ? " is-current" : ""}`}
                    type="button"
                    onClick={() => select(game.id)}
                  >
                    <span className="level-tile__art">
                      <Pixel name={game.icon} size={64} />
                    </span>
                    <span className="level-tile__name">{game.label}</span>
                    <span className="level-tile__tag">{game.tag}</span>
                    <span aria-label={`${earned} of 3 stars`} className="level-tile__stars" role="img">
                      {[0, 1, 2].map((index) => (
                        <span key={index} className={index < earned ? "is-lit" : ""}>
                          ★
                        </span>
                      ))}
                    </span>
                    <span className="level-tile__best">{best ? `Best ${best} / ${game.outOf}` : "Not played yet"}</span>
                    <span className="level-tile__go">{current ? "Playing" : "Play ▶"}</span>
                  </button>
                </li>
              );
            })}
            {comingSoon.map((name) => (
              <li key={name}>
                <div aria-label={`${name}: coming soon`} className="level-tile is-locked" role="note">
                  <span className="level-tile__art">
                    <Pixel name="locked" size={64} />
                  </span>
                  <span className="level-tile__name">{name}</span>
                  <span className="level-tile__tag">Coming soon</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. The arena. `key` gives a fresh start on every new game or replay. */}
        <section ref={arena} aria-labelledby="arena-title" className="arena">
          <header className="arena__head">
            <Pixel name={active.icon} size={40} />
            <div>
              <p className="games-kicker">Now playing</p>
              <h2 id="arena-title">{active.label}</h2>
            </div>
          </header>
          <p className="game-about">{active.about}</p>
          <div key={`${active.id}-${round}`} className="game">
            {active.play((score) => finished(active.id, score))}
          </div>
          <p className="game-stats">
            {record.plays ? (
              <>
                Best <b>{record.best}</b> / {active.outOf} · Played <b>{record.plays}</b> time{record.plays === 1 ? "" : "s"}
              </>
            ) : (
              "Your scores, XP and streak are saved in this browser only. Nothing is sent anywhere."
            )}
          </p>
        </section>
      </div>
      {/* Floats in the corner, over the page, until closed. */}
      <ScamDrop />
    </div>
  );
}
