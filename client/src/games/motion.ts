// ---------------------------------------------------------------------------
// games/motion.ts - the Games page's game feel, made with Anime.js.
//
//   playIntro      the level tiles pop in one by one, the mascot jumps in
//                  and the XP bar fills up block by block
//   useGameMotion  watches the game area and reacts to what happens there:
//                    right answer  the card bounces, the score pops
//                    wrong answer  the card shakes
//                    round over    a burst of pixel blocks
//                  so the games themselves need no animation code.
//
// Rules:
//   * Nothing runs for visitors who ask for less motion (their system's
//     "reduce motion" setting), or while the tab is hidden.
//   * Animations only move and scale things. Nothing starts invisible, so
//     if an animation never runs, the page still looks right.
// ---------------------------------------------------------------------------

import { animate, stagger, utils } from "animejs";
import { useEffect, type RefObject } from "react";

function calm(): boolean {
  return document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The page opening: tiles, mascot and XP bar.
export function playIntro(root: HTMLElement): void {
  if (calm()) return;
  animate(root.querySelectorAll(".level-tile"), {
    y: { from: 28 },
    scale: { from: 0.85 },
    delay: stagger(70, { start: 150 }),
    duration: 650,
    ease: "outBack(1.6)",
  });
  // The wrapper, not the mascot itself: the mascot's CSS "bob" animation
  // owns its transform and would hide this drop.
  animate(root.querySelectorAll(".games-hero__mascot"), {
    y: { from: -70 },
    rotate: { from: -12 },
    duration: 700,
    ease: "outBounce",
  });
  animate(root.querySelectorAll(".xp-bar__cell.is-full"), {
    scaleY: { from: 0.15 },
    delay: stagger(60, { start: 400 }),
    duration: 300,
    ease: "outQuad",
  });
}

// A right answer: a small happy bounce, and the score pops.
function cheer(game: HTMLElement): void {
  animate(game.querySelectorAll(".game-card"), {
    scale: [1, 1.025, 1],
    duration: 420,
    ease: "outQuad",
  });
  animate(game.querySelectorAll(".game-progress__score"), {
    scale: [1, 1.5, 1],
    duration: 500,
    ease: "outElastic(1, .5)",
  });
}

// A wrong answer: a short shake, like a "no".
function shake(game: HTMLElement): void {
  animate(game.querySelectorAll(".game-card"), {
    x: [0, -10, 10, -7, 7, -3, 0],
    duration: 450,
    ease: "inOutSine",
  });
}

const BURST_COLOURS = ["#f2c14e", "#4caf50", "#e0533d", "#3d7be0", "#c79bff"];

// A finished round: pixel blocks fly out from the score card, then go.
function burst(card: HTMLElement): void {
  const layer = document.createElement("div");
  layer.className = "pixel-burst";
  layer.setAttribute("aria-hidden", "true");
  const blocks = Array.from({ length: 24 }, (_, index) => {
    const block = document.createElement("span");
    block.style.background = BURST_COLOURS[index % BURST_COLOURS.length];
    layer.append(block);
    return block;
  });
  card.append(layer);
  animate(blocks, {
    x: () => utils.random(-220, 220),
    y: () => utils.random(-160, 40),
    rotate: () => utils.random(-180, 180),
    scale: [{ to: 1.3, duration: 200 }, { to: 0, duration: 700, delay: 300 }],
    delay: stagger(12),
    duration: 900,
    ease: "outCirc",
    onComplete: () => layer.remove(),
  });
}

// Watch the game area for a verdict or a finished round. React often
// reuses an element and only changes its class, so after every change we
// look at what is on screen now, and react once per verdict or round.
export function useGameMotion(game: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = game.current;
    if (!root) return;
    const seen = new WeakSet<Element>();
    let wasComplete = false;
    const observer = new MutationObserver(() => {
      const complete = root.querySelector<HTMLElement>(".game-complete");
      if (complete && !wasComplete) {
        wasComplete = true;
        if (!calm()) burst(complete);
        return;
      }
      if (!complete) wasComplete = false;
      const verdict = root.querySelector(".game-verdict");
      if (!verdict || seen.has(verdict) || complete) return;
      seen.add(verdict);
      if (calm()) return;
      if (verdict.classList.contains("is-right")) cheer(root);
      else shake(root);
    });
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [game]);
}
