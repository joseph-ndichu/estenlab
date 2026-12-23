// ---------------------------------------------------------------------------
// games/CipherWheel.tsx - a message hidden with a Caesar cipher (every
// letter moved the same number of places along the alphabet). Turn the
// wheel until it reads as plain English. Fewer turns score more.
//
// The lesson is in the ending: there are only 25 possible keys, so this
// cipher can always be broken by trying them all - which is exactly why
// real encryption uses keys far too many to try.
// ---------------------------------------------------------------------------

import { useMemo, useState } from "react";
import { cipherPhrases } from "./cipherData";
import { dayKey, seededRandom } from "./progress";

const A = 65;

// Move every letter `shift` places along the alphabet (other characters stay).
export function caesar(text: string, shift: number): string {
  return text.replace(/[A-Z]/g, (letter) => String.fromCharCode(((letter.charCodeAt(0) - A + shift + 26 * 2) % 26) + A));
}

// 10 points for the shortest route (or close to it), fewer for wandering.
export function cipherScore(turns: number, key: number): number {
  const shortest = Math.min(key, 26 - key);
  return Math.max(1, 10 - Math.max(0, Math.ceil((turns - shortest - 2) / 2)));
}

function deal(random: () => number) {
  return { phrase: cipherPhrases[Math.floor(random() * cipherPhrases.length)], key: 1 + Math.floor(random() * 25) };
}

export function CipherWheel({ onFinish }: { onFinish: (score: number) => void }) {
  const [round, setRound] = useState(0);
  const { phrase, key } = useMemo(() => deal(round === 0 ? seededRandom(`cipher-${dayKey()}`) : Math.random), [round]);
  const [turn, setTurn] = useState(0); // where the wheel is now (0-25)
  const [turns, setTurns] = useState(0); // how many times it was turned

  const secret = caesar(phrase.text, key);
  const solved = turn === key;

  function move(step: number) {
    if (solved) return;
    const next = (turn + step + 26) % 26;
    setTurn(next);
    setTurns(turns + 1);
    if (next === key) onFinish(cipherScore(turns + 1, key));
  }

  return (
    <div className="game-card">
      <div className="game-progress">
        <span>Wheel at {turn}</span>
        <span aria-hidden="true" className="dial">
          {Array.from({ length: 26 }, (_, index) => (
            <span key={index} className={`dial__tick${index === turn ? " is-now" : ""}`} />
          ))}
        </span>
        <span className="game-progress__score">
          {turns} turn{turns === 1 ? "" : "s"}
        </span>
      </div>
      <p className="game-question">Turn the wheel until the message reads as plain English.</p>
      <p aria-live="polite" className={`cipher${solved ? " is-solved" : ""}`}>
        {caesar(secret, -turn)}
      </p>
      {solved ? (
        <div className="game-result game-complete" role="status">
          <p className="game-verdict is-right">
            Cracked in {turns} turn{turns === 1 ? "" : "s"}: {cipherScore(turns, key)} of 10 points.
          </p>
          <p>{phrase.note}</p>
          <p>
            You broke this cipher by trying keys, and there were only 25 to try. Real encryption has more possible keys
            than there are atoms on Earth, which is why guessing does not work against it.
          </p>
          <p className="game-actions">
            <button
              autoFocus
              className="btn btn--solid"
              type="button"
              onClick={() => {
                setRound((value) => value + 1);
                setTurn(0);
                setTurns(0);
              }}
            >
              Another message
            </button>
          </p>
        </div>
      ) : (
        <p className="game-actions">
          <button className="btn" type="button" onClick={() => move(-1)}>
            ← Turn back
          </button>
          <button className="btn btn--solid" type="button" onClick={() => move(1)}>
            Turn forward →
          </button>
        </p>
      )}
    </div>
  );
}
