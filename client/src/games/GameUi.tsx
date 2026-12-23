// ---------------------------------------------------------------------------
// games/GameUi.tsx - small pieces every game shares.
//
//   GameProgress   "Message 3 of 6" as a row of blocks, plus the score
// ---------------------------------------------------------------------------

export function GameProgress({ label, step, total, score }: { label: string; step: number; total: number; score: number }) {
  return (
    <div className="game-progress">
      <span>
        {label} {step} of {total}
      </span>
      <span aria-hidden="true" className="block-bar">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={`block-bar__cell${index < step - 1 ? " is-done" : index === step - 1 ? " is-now" : ""}`} />
        ))}
      </span>
      <span className="game-progress__score">Score {score}</span>
    </div>
  );
}
