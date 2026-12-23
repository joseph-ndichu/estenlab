// ---------------------------------------------------------------------------
// lab/Exposure.tsx - "What websites see": a live read-out of everything this
// page could learn about the visitor's device without asking.
//
// It runs by itself when the lab opens. The details are read by the
// visitor's own browser (readout.ts) and shown only to them; the one thing
// the server adds is the internet address it received the request from.
// ---------------------------------------------------------------------------

import { useEffect, useState } from "react";
import { collectSignals, fingerprintOf, groupNames, type Signal, type SignalGroup } from "./readout";
import { labApi, type LabResult } from "./labApi";

const GROUPS: SignalGroup[] = ["place", "device", "settings"];
const REVEAL_MS = 120; // one line at a time, so the list can be read as it grows

export function Exposure({ onResult }: { onResult: (result: LabResult) => void }) {
  const [signals, setSignals] = useState<Signal[] | null>(null);
  const [fingerprint, setFingerprint] = useState("");
  const [seconds, setSeconds] = useState("");
  const [shown, setShown] = useState(0);
  const [run, setRun] = useState(0);

  // Read everything.
  useEffect(() => {
    let cancelled = false;
    const started = performance.now();
    setSignals(null);
    setShown(0);
    void (async () => {
      const connection = await labApi.me().catch(() => null);
      const found = await collectSignals(connection);
      const code = await fingerprintOf(found);
      if (cancelled) return;
      setSeconds(((performance.now() - started) / 1000).toFixed(1));
      setFingerprint(code);
      setSignals(found);
    })();
    return () => {
      cancelled = true;
    };
  }, [run]);

  // Reveal it line by line (all at once for visitors who ask for less motion).
  useEffect(() => {
    if (!signals) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setShown(signals.length);
    const timer = setInterval(() => setShown((value) => Math.min(value + 1, signals.length)), REVEAL_MS);
    return () => clearInterval(timer);
  }, [signals]);

  const total = signals?.length ?? 0;
  const done = signals !== null && shown >= total;
  const known = signals?.filter((signal) => signal.value !== null).length ?? 0;
  const hidden = total - known;
  const stable = signals?.filter((signal) => signal.stable && signal.value !== null).length ?? 0;

  useEffect(() => {
    if (done) onResult({ tone: "warn", text: `${known} details readable` });
  }, [done, known, onResult]);

  const visible = new Set(signals?.slice(0, shown).map((signal) => signal.id));

  return (
    <div className="lab-panel">
      <div className="lab-scan" role="status">
        {done ? (
          <>
            <p className="lab-kicker">Finished in {seconds} seconds</p>
            <h2 className="lab-headline">
              This page just learned <b>{known} things</b> about you. It never asked your permission.
            </h2>
            <p className="lab-lede">
              No pop-up, no “Allow”. Every website, advert and hidden tracking script you load can read the same details. Here they were
              read by your own browser and shown only to you: EstenLab keeps none of it.
            </p>
          </>
        ) : (
          <>
            <p className="lab-kicker">{signals ? `Reading your browser: ${shown} of ${total}` : "Reading your browser"}</p>
            <progress aria-label="Progress" className="lab-progress" max={total || 1} value={signals ? shown : undefined} />
          </>
        )}
      </div>

      <div className="lab-groups">
        {GROUPS.map((group) => {
          const rows = signals?.filter((signal) => signal.group === group && visible.has(signal.id)) ?? [];
          if (!rows.length) return null;
          return (
            <section key={group} aria-label={groupNames[group]} className="lab-group">
              <h3>{groupNames[group]}</h3>
              <dl className="lab-readout">
                {rows.map((signal) => (
                  <div key={signal.id} className="lab-row">
                    <dt>{signal.label}</dt>
                    <dd className={`lab-row__value${signal.value === null ? " is-hidden" : ""}`}>{signal.value ?? "Not revealed by your browser"}</dd>
                    <dd className="lab-row__why">{signal.why}</dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}
      </div>

      {done && (
        <>
          <section aria-label="Your browser's fingerprint" className="lab-fingerprint">
            <p className="lab-kicker">Your browser’s fingerprint</p>
            <p className="lab-fingerprint__code">{fingerprint}</p>
            <p>
              This code was worked out from the {stable} details above that rarely change. It uses no cookie and no login. A website that
              computes a code like it can recognise your browser tomorrow, after you clear your cookies, and usually in a private window
              too. Research by the Electronic Frontier Foundation found that more than 8 in 10 browsers had a fingerprint shared with
              nobody else in the study.
            </p>
            <p>
              <b>Try it:</b> open this page in a private (incognito) window and compare the code.
            </p>
          </section>

          <div className="about-card lab-advice">
            <h3>What you can do</h3>
            <ul className="practice-list">
              <li>
                Use a browser that blurs these details. Firefox (set Enhanced Tracking Protection to Strict), Brave and Safari each hide
                or randomise some of them.
              </li>
              <li>A VPN changes only one line of this list: your internet address. Everything else stays the same.</li>
              <li>Keep the browser updated. The version number above is the first thing an attacker checks.</li>
              <li>Remove browser extensions you do not use. Each one can read every page you open.</li>
            </ul>
            {hidden > 0 && (
              <p className="lab-note">
                Your browser already kept {hidden} detail{hidden === 1 ? "" : "s"} to itself. That is a good sign.
              </p>
            )}
            <p className="game-actions">
              <button className="btn" type="button" onClick={() => setRun((value) => value + 1)}>
                Run it again
              </button>
            </p>
          </div>
        </>
      )}
    </div>
  );
}
