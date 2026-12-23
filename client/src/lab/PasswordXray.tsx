// ---------------------------------------------------------------------------
// lab/PasswordXray.tsx - how long a password would survive an attack, and
// whether criminals already have it.
//
// The password stays in this component's memory only: it is never put in
// the address bar, in storage or in a request. The leak check sends five
// characters of its hash (password.ts) and the page shows the visitor
// exactly what was sent.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from "react";
import type { LabResult } from "./labApi";
import { describeDuration, estimatePassword, leakCount, type LeakResult } from "./password";

type Leak = { state: "idle" } | { state: "checking" } | { state: "done"; result: LeakResult } | { state: "error"; message: string };

const TONES = ["bad", "bad", "warn", "good", "good"] as const;

export function PasswordXray({ onResult }: { onResult: (result: LabResult) => void }) {
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [leak, setLeak] = useState<Leak>({ state: "idle" });
  const request = useRef<AbortController | null>(null);
  const canHash = typeof crypto !== "undefined" && Boolean(crypto.subtle);

  const estimate = useMemo(() => (password ? estimatePassword(password) : null), [password]);
  const time = estimate ? describeDuration(estimate.seconds) : "";

  function change(value: string) {
    request.current?.abort(); // an answer about the old text must not appear under the new one
    setPassword(value);
    setLeak({ state: "idle" });
  }

  async function checkLeaks() {
    if (!password) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLeak({ state: "checking" });
    try {
      const result = await leakCount(password, controller.signal);
      if (!controller.signal.aborted) setLeak({ state: "done", result });
    } catch (error) {
      if (controller.signal.aborted) return;
      setLeak({ state: "error", message: error instanceof Error ? error.message : "The check could not be completed. Please try again." });
    }
  }

  useEffect(() => () => request.current?.abort(), []);

  // The one-line summary for the lab's strip (never the password itself).
  useEffect(() => {
    if (!estimate) return;
    if (leak.state === "done" && leak.result.timesSeen > 0) onResult({ tone: "bad", text: "Found in known leaks" });
    else onResult({ tone: TONES[estimate.level], text: `${estimate.label}: ${time}` });
  }, [estimate, leak, time, onResult]);

  const found = leak.state === "done" && leak.result.timesSeen > 0;

  return (
    <div className="lab-panel">
      <h2 className="lab-headline">How long would your password last?</h2>
      <p className="lab-lede">
        When a website is breached, criminals take its password list home and guess at it with machines that try billions of
        combinations a second. Type a password to see how long it would hold, then check whether it is already in their hands.
      </p>

      <div className="lab-entry">
        <label className="field lab-entry__field">
          <span>Password to test</span>
          <input
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            maxLength={128}
            spellCheck={false}
            type={visible ? "text" : "password"}
            value={password}
            onChange={(event) => change(event.target.value)}
          />
        </label>
        <button aria-pressed={visible} className="btn" type="button" onClick={() => setVisible((value) => !value)}>
          {visible ? "Hide" : "Show"}
        </button>
        <button className="btn" disabled={!password} type="button" onClick={() => change("")}>
          Clear
        </button>
      </div>
      <p className="lab-note">
        As a rule, never type a real password into a website that offers to test it. This page is built so that it cannot see yours: the
        sums are done on your device, and the leak check shows you exactly what it sends. If you would rather not, test an old password.
      </p>

      {estimate && (
        <section aria-label="Time to crack" aria-live="polite" className={`lab-result is-${TONES[estimate.level]}`}>
          <p className="lab-kicker">Time to crack</p>
          <p className="lab-result__big">{time.charAt(0).toUpperCase() + time.slice(1)}</p>
          <div aria-hidden="true" className={`lab-meter is-level-${estimate.level}`}>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </div>
          <p className="lab-result__label">{estimate.label}</p>
          {estimate.findings.length > 0 && (
            <ul className="practice-list">
              {estimate.findings.map((finding) => (
                <li key={finding}>{finding}</li>
              ))}
            </ul>
          )}
          <p className="lab-note">
            An estimate, assuming one graphics card making ten billion guesses a second against a poorly protected leak. Well-run
            websites slow this down; attackers with more hardware speed it up.
          </p>
        </section>
      )}

      {estimate && (
        <section aria-label="Leak check" className="lab-leak">
          <h3>Is it already in criminals’ hands?</h3>
          <p>
            Hundreds of millions of real passwords from past data breaches are public, and attackers try those first. This checks yours
            against that list without revealing it.
          </p>
          {!canHash ? (
            <p className="lab-note">This check needs a secure (https) connection, which this page does not have right now.</p>
          ) : (
            <p className="game-actions">
              <button className="btn btn--solid" disabled={leak.state === "checking"} type="button" onClick={checkLeaks}>
                {leak.state === "checking" ? "Checking…" : leak.state === "done" ? "Check again" : "Check against known leaks"}
              </button>
            </p>
          )}

          <div aria-live="polite">
            {leak.state === "error" && <p className="lab-error">{leak.message}</p>}
            {leak.state === "done" && (
              <>
                <div className={`lab-result ${found ? "is-bad" : "is-good"}`}>
                  <p className="lab-kicker">{found ? "Found in data breaches" : "Not found"}</p>
                  <p className="lab-result__big">{found ? `${leak.result.timesSeen.toLocaleString("en")} times` : "Not in any known leak"}</p>
                  <p>
                    {found
                      ? "This exact password has been exposed in past breaches, so it is on the lists attackers try first, however strong it looks. If you use it anywhere, change it there today, and never reuse it."
                      : "That is good news, but not a guarantee: it only means the password is not in the breaches that have been made public."}
                  </p>
                </div>

                <div className="lab-proof">
                  <p className="lab-kicker">What left your device</p>
                  <dl>
                    <div>
                      <dt>1. Scrambled on your device</dt>
                      <dd>
                        <code>
                          <mark>{leak.result.prefix}</mark>
                          {leak.result.hash.slice(5)}
                        </code>
                      </dd>
                    </div>
                    <div>
                      <dt>2. Sent to be checked</dt>
                      <dd>
                        <code>
                          <mark>{leak.result.prefix}</mark>
                        </code>{" "}
                        the first five characters, nothing else
                      </dd>
                    </div>
                    <div>
                      <dt>3. Came back</dt>
                      <dd>
                        {leak.result.candidates.toLocaleString("en")} leaked passwords whose scrambled form starts the same way. Your
                        browser looked through them for yours; nobody else can tell which one you asked about.
                      </dd>
                    </div>
                  </dl>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      <div className="about-card lab-advice">
        <h3>What makes a password last</h3>
        <ul className="practice-list">
          <li>Length beats cleverness. Four or five unrelated words are stronger than a short jumble of symbols, and easier to type.</li>
          <li>One password per account. A leaked password is only dangerous where it is reused.</li>
          <li>Let a password manager invent and remember them. You then need to remember just one.</li>
          <li>Add two-step sign-in to your email and money accounts, so a stolen password is not enough.</li>
        </ul>
      </div>
    </div>
  );
}
