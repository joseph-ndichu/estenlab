// ---------------------------------------------------------------------------
// festive/ChristmasShower.tsx - a short Christmas shower and greeting.
//
// Once a day during the season (season.ts), the first page a visitor opens
// gets about 8 seconds of falling snowflakes, gold stars and little gift
// boxes, plus a small greeting card with a seasonal security tip.
//
//   * it never blocks the page: the shower ignores clicks and taps, and the
//     card sits in a corner (it fades by itself, or can be closed)
//   * visitors who ask their device for reduced motion get the card only
//   * decorative pieces are hidden from screen readers; the card is read out
//   * not shown on the admin page
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { claimToday } from "./season";

const PIECES = 46;
const SHOWER_MS = 8_500;
const CARD_MS = 11_000;

type Kind = "snow" | "star" | "gift";
type Piece = { id: number; kind: Kind; left: number; size: number; delay: number; fall: number; drift: number; spin: number };

function makePieces(): Piece[] {
  return Array.from({ length: PIECES }, (_, id) => {
    const roll = Math.random();
    const kind: Kind = roll < 0.6 ? "snow" : roll < 0.82 ? "star" : "gift";
    return {
      id,
      kind,
      left: Math.random() * 100,
      size: kind === "snow" ? 8 + Math.random() * 10 : 14 + Math.random() * 10,
      delay: Math.random() * 3.2,
      fall: 4.5 + Math.random() * 3,
      drift: (Math.random() - 0.5) * 120,
      spin: (Math.random() - 0.5) * 540,
    };
  });
}

function PieceArt({ kind }: { kind: Kind }) {
  if (kind === "star") {
    return (
      <svg viewBox="0 0 24 24" width="100%" height="100%">
        <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z" fill="#f2c94c" />
      </svg>
    );
  }
  if (kind === "gift") {
    return (
      <svg viewBox="0 0 24 24" width="100%" height="100%">
        <rect x="3" y="9" width="18" height="12" rx="1.5" fill="#c0392b" />
        <rect x="2" y="6" width="20" height="4" rx="1" fill="#e74c3c" />
        <rect x="10.5" y="6" width="3" height="15" fill="#f2c94c" />
        <path d="M12 6c-2-4-6-4-6-1.5S10 6 12 6zm0 0c2-4 6-4 6-1.5S14 6 12 6z" fill="#f2c94c" />
      </svg>
    );
  }
  return <span className="festive__flake" />;
}

export function ChristmasShower() {
  const { pathname } = useLocation();
  const [show, setShow] = useState(false);
  const [card, setCard] = useState(false);
  const [falling, setFalling] = useState(false);
  const pieces = useMemo(makePieces, []);

  // Decide once, on the first page of the visit (never on the admin page).
  useEffect(() => {
    if (pathname.startsWith("/admin") || !claimToday()) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setShow(true);
    setCard(true);
    setFalling(!calm);
    const stopFalling = window.setTimeout(() => setFalling(false), SHOWER_MS);
    const hideCard = window.setTimeout(() => setCard(false), CARD_MS);
    return () => {
      window.clearTimeout(stopFalling);
      window.clearTimeout(hideCard);
    };
    // Only the first page of the visit decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!show) return null;
  return (
    <>
      {falling && (
        <div aria-hidden="true" className="festive">
          {pieces.map((piece) => (
            <span
              key={piece.id}
              className={`festive__piece festive__piece--${piece.kind}`}
              style={
                {
                  left: `${piece.left}%`,
                  width: `${piece.size}px`,
                  height: `${piece.size}px`,
                  animationDuration: `${piece.fall}s`,
                  animationDelay: `${piece.delay}s`,
                  "--drift": `${piece.drift}px`,
                  "--spin": `${piece.spin}deg`,
                } as React.CSSProperties
              }
            >
              <PieceArt kind={piece.kind} />
            </span>
          ))}
        </div>
      )}
      {card && (
        <div className="festive-card" role="status">
          <p className="festive-card__title">
            <span aria-hidden="true">🎄 </span>Merry Christmas from EstenLab
          </p>
          <p className="festive-card__tip">
            Stay safe this season. Holiday deals and delivery messages are a favourite trick of scammers. Check before you
            click or pay.
          </p>
          <button aria-label="Close the greeting" className="festive-card__close" type="button" onClick={() => setCard(false)}>
            ×
          </button>
        </div>
      )}
    </>
  );
}
