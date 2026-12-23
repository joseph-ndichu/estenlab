// ---------------------------------------------------------------------------
// games/SpotTheScam.tsx - six messages; decide "Scam" or "Genuine" for each.
//
// After every answer the game shows what a careful reader would notice, so a
// wrong answer teaches as much as a right one. Today's round is the same for
// every visitor; "Play again" deals a random one.
// ---------------------------------------------------------------------------

import { useMemo, useState } from "react";
import { GameProgress } from "./GameUi";
import { dayKey, pick, seededRandom } from "./progress";
import { scamMessages, type ScamMessage } from "./scamData";

const SCAMS = 4;
const GENUINE = 2;

// Four scams and two genuine messages, in a mixed order.
export function dealRound(random: () => number): ScamMessage[] {
  const scams = pick(scamMessages.filter((message) => message.scam), SCAMS, random);
  const genuine = pick(scamMessages.filter((message) => !message.scam), GENUINE, random);
  return pick([...scams, ...genuine], SCAMS + GENUINE, random);
}

export function SpotTheScam({ onFinish }: { onFinish: (score: number) => void }) {
  const [round, setRound] = useState(0); // 0 = today's round
  const messages = useMemo(() => dealRound(round === 0 ? seededRandom(`scam-${dayKey()}`) : Math.random), [round]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<boolean | null>(null); // what the player said for this message
  const [score, setScore] = useState(0);

  const message = messages[index];
  const done = index >= messages.length;

  function choose(saidScam: boolean) {
    if (answer !== null) return;
    setAnswer(saidScam);
    if (saidScam === message.scam) setScore((value) => value + 1);
  }

  function next() {
    setAnswer(null);
    if (index + 1 >= messages.length) onFinish(score);
    setIndex(index + 1);
  }

  function again() {
    setRound((value) => value + 1);
    setIndex(0);
    setAnswer(null);
    setScore(0);
  }

  if (done) {
    return (
      <div className="game-card game-complete" role="status">
        <h3>
          You spotted {score} of {messages.length}
        </h3>
        <p>
          {score === messages.length
            ? "A perfect round. You would be very hard to fool."
            : score >= messages.length - 2
              ? "Good instincts. The ones you missed are the ones scammers rely on."
              : "These are built to fool people in a hurry. Read the clues again, then try another round."}
        </p>
        <p className="game-actions">
          <button className="btn btn--solid" type="button" onClick={again}>
            Play again
          </button>
        </p>
      </div>
    );
  }

  const right = answer !== null && answer === message.scam;
  return (
    <div className="game-card">
      <GameProgress label="Message" step={index + 1} total={messages.length} score={score} />
      <figure className="msg">
        <figcaption className="msg__head">
          <span className="chip">{message.channel}</span>
          <span className="msg__from">From: {message.from}</span>
        </figcaption>
        <blockquote className="msg__text">{message.text}</blockquote>
      </figure>

      {answer === null ? (
        <p className="game-actions">
          <button className="btn btn--danger" type="button" onClick={() => choose(true)}>
            It is a scam
          </button>
          <button className="btn btn--safe" type="button" onClick={() => choose(false)}>
            It is genuine
          </button>
        </p>
      ) : (
        <div className="game-result" role="status">
          <p className={`game-verdict ${right ? "is-right" : "is-wrong"}`}>
            {right ? "Correct." : "Not quite."} This one is {message.scam ? "a scam" : "genuine"}.
          </p>
          <ul className="practice-list">
            {message.clues.map((clue) => (
              <li key={clue}>{clue}</li>
            ))}
          </ul>
          <p className="game-actions">
            <button autoFocus className="btn btn--solid" type="button" onClick={next}>
              {index + 1 >= messages.length ? "See my score" : "Next message"}
            </button>
          </p>
        </div>
      )}
    </div>
  );
}
