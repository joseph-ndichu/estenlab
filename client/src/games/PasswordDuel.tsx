// ---------------------------------------------------------------------------
// games/PasswordDuel.tsx - two made-up passwords; pick the stronger one.
//
// The player never types a password: nobody should type a real one into a
// website to "test" it, so this game only ever shows invented examples.
// ---------------------------------------------------------------------------

import { useMemo, useState } from "react";
import { passwordPairs, type PasswordPair } from "./passwordData";
import { GameProgress } from "./GameUi";
import { dayKey, pick, seededRandom } from "./progress";

const ROUNDS = 6;

type Shown = { pair: PasswordPair; flipped: boolean }; // flipped: shown in the other order

export function dealPairs(random: () => number): Shown[] {
  return pick(passwordPairs, ROUNDS, random).map((pair) => ({ pair, flipped: random() < 0.5 }));
}

export function PasswordDuel({ onFinish }: { onFinish: (score: number) => void }) {
  const [round, setRound] = useState(0);
  const pairs = useMemo(() => dealPairs(round === 0 ? seededRandom(`password-${dayKey()}`) : Math.random), [round]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null); // 0 or 1 in the pair's own order
  const [score, setScore] = useState(0);

  if (index >= pairs.length) {
    return (
      <div className="game-card game-complete" role="status">
        <h3>
          {score} of {pairs.length} correct
        </h3>
        <p>The pattern to remember: long and unpredictable beats short and clever, and every account needs its own.</p>
        <p className="game-actions">
          <button
            className="btn btn--solid"
            type="button"
            onClick={() => {
              setRound((value) => value + 1);
              setIndex(0);
              setPicked(null);
              setScore(0);
            }}
          >
            Play again
          </button>
        </p>
      </div>
    );
  }

  const { pair, flipped } = pairs[index];
  const shown = flipped ? [1, 0] : [0, 1];

  function choose(option: number) {
    if (picked !== null) return;
    setPicked(option);
    if (option === pair.stronger) setScore((value) => value + 1);
  }

  return (
    <div className="game-card">
      <GameProgress label="Pair" step={index + 1} total={pairs.length} score={score} />
      <p className="game-question">Which password is harder to crack?</p>
      <div className="duel">
        {shown.map((option) => {
          const state = picked === null ? "" : option === pair.stronger ? " is-right" : option === picked ? " is-wrong" : "";
          return (
            <button
              key={option}
              className={`duel__option${state}`}
              disabled={picked !== null}
              type="button"
              onClick={() => choose(option)}
            >
              {pair.options[option]}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="game-result" role="status">
          <p className={`game-verdict ${picked === pair.stronger ? "is-right" : "is-wrong"}`}>
            {picked === pair.stronger ? "Correct." : "Not quite."}
          </p>
          <p>{pair.why}</p>
          <p className="game-actions">
            <button
              autoFocus
              className="btn btn--solid"
              type="button"
              onClick={() => {
                if (index + 1 >= pairs.length) onFinish(score);
                setPicked(null);
                setIndex(index + 1);
              }}
            >
              {index + 1 >= pairs.length ? "See my score" : "Next pair"}
            </button>
          </p>
        </div>
      )}
      <p className="game-note">These are made-up examples. Never type a real password into a website to test it.</p>
    </div>
  );
}
