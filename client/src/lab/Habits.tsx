// ---------------------------------------------------------------------------
// lab/Habits.tsx - the Habits check-up: eight questions, then a score and a
// personal plan with the most valuable fix first.
//
// The questions, weights and advice live in habitPlan.ts. Answers stay in this
// browser (so the plan is still there next visit) and are never sent.
// ---------------------------------------------------------------------------

import { useEffect, useState } from "react";
import { habits, readAnswers, saveAnswers, scoreHabits, type Answers } from "./habitPlan";
import type { LabResult } from "./labApi";

function band(score: number): { label: string; tone: LabResult["tone"]; line: string } {
  if (score >= 85) return { label: "Well defended", tone: "good", line: "You are a harder target than most people. Keep the habits, and close the last gaps below." };
  if (score >= 60) return { label: "Partly covered", tone: "warn", line: "The basics are there, but there are gaps an attacker would find. Start at the top of the plan." };
  return { label: "Exposed", tone: "bad", line: "Right now the common attacks would work on you. The good news: the first two fixes below remove most of the risk." };
}

export function Habits({ onResult }: { onResult: (result: LabResult) => void }) {
  const [answers, setAnswers] = useState<Answers>(readAnswers);
  const { score, answered, plan } = scoreHabits(answers);
  const complete = answered === habits.length;
  const result = band(score);

  useEffect(() => {
    if (complete) onResult({ tone: result.tone, text: `${score} out of 100` });
    else if (answered) onResult({ tone: "info", text: `${answered} of ${habits.length} answered` });
  }, [complete, answered, score, result.tone, onResult]);

  function choose(id: string, value: number) {
    setAnswers((current) => {
      const next = { ...current, [id]: value };
      saveAnswers(next);
      return next;
    });
  }

  return (
    <div className="lab-panel">
      <h2 className="lab-headline">Eight habits decide most of your risk</h2>
      <p className="lab-lede">
        Technology is rarely what fails. Answer honestly for how you do things today; you get a score and a short plan with the most
        valuable fix first. Your answers stay in this browser.
      </p>

      <ol className="lab-questions">
        {habits.map((habit, index) => (
          <li key={habit.id}>
            <fieldset className="lab-question">
              <legend>
                <span className="lab-question__number">{index + 1}</span>
                {habit.question}
              </legend>
              {habit.answers.map((answer, value) => (
                <label key={answer} className={`lab-choice${answers[habit.id] === value ? " is-chosen" : ""}`}>
                  <input checked={answers[habit.id] === value} name={`habit-${habit.id}`} type="radio" onChange={() => choose(habit.id, value)} />
                  <span>{answer}</span>
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ol>

      <div aria-live="polite">
        {!complete ? (
          <p className="lab-note">
            {answered} of {habits.length} answered. Your score and plan appear when all are done.
          </p>
        ) : (
          <>
            <section aria-label="Your score" className={`lab-result is-${result.tone}`}>
              <p className="lab-kicker">Your habits score</p>
              <p className="lab-result__big">
                {score} <span className="lab-result__of">out of 100</span>
              </p>
              <p className="lab-result__label">{result.label}</p>
              <p>{result.line}</p>
            </section>

            {plan.length > 0 ? (
              <section aria-label="Your plan" className="lab-plan">
                <h3>Your plan, most valuable first</h3>
                <ol>
                  {plan.map((habit, index) => (
                    <li key={habit.id} className="lab-plan__item">
                      <p className="lab-plan__risk">
                        {index < 2 && <span className="chip">Start here </span>}
                        {habit.risk}
                      </p>
                      <ul className="practice-list">
                        {habit.steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </section>
            ) : (
              <p className="lab-note">Nothing left to fix on this list. Review it again in a few months: habits drift.</p>
            )}
          </>
        )}
        {answered > 0 && (
          <p className="game-actions">
            <button
              className="btn"
              type="button"
              onClick={() => {
                setAnswers({});
                saveAnswers({});
              }}
            >
              Clear my answers
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
