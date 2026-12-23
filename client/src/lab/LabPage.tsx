// ---------------------------------------------------------------------------
// lab/LabPage.tsx - the Security Lab (/lab): four live tests of the
// visitor's own online security.
//
//   What websites see   everything a page can read about your device (runs by itself)
//   Password X-ray      time to crack, and whether it has already leaked
//   Email & website     can your address be forged; is your site's door locked
//   Habits check-up     eight questions, a score and a plan
//
// The chosen test is in the address (?test=password) so it can be shared.
// Each tab doubles as that test's result line, so the row of tabs reads as
// a one-glance report. All four tests stay loaded while the visitor moves
// between them: a result is never lost by switching tabs.
//
// Privacy: nothing a visitor types or reveals here is stored by the server
// (see server/src/lab/routes.ts). To add a test: write its component, then
// add it to `tests` below.
// ---------------------------------------------------------------------------

import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { pageMeta } from "../../../shared/seo";
import { PageIntro } from "../components/Library";
import { useMeta } from "../lib/useMeta";
import { DomainCheck } from "./DomainCheck";
import { Exposure } from "./Exposure";
import { Habits } from "./Habits";
import type { LabResult } from "./labApi";
import { PasswordXray } from "./PasswordXray";

const meta = pageMeta("lab", "/lab");

type TestId = "exposure" | "password" | "domain" | "habits";
type Test = { id: TestId; label: string; idle: string; render: (onResult: (result: LabResult) => void) => ReactNode };

const tests: Test[] = [
  { id: "exposure", label: "What websites see", idle: "Running now", render: (onResult) => <Exposure onResult={onResult} /> },
  { id: "password", label: "Password X-ray", idle: "Not tested yet", render: (onResult) => <PasswordXray onResult={onResult} /> },
  { id: "domain", label: "Email & website", idle: "Not tested yet", render: (onResult) => <DomainCheck onResult={onResult} /> },
  { id: "habits", label: "Habits check-up", idle: "Not answered yet", render: (onResult) => <Habits onResult={onResult} /> },
];
const ids = tests.map((test) => test.id);

export function LabPage() {
  useMeta(meta);
  const [params, setParams] = useSearchParams();
  const requested = params.get("test") as TestId | null;
  const active = tests.find((test) => test.id === requested) ?? tests[0];
  const [results, setResults] = useState<Partial<Record<TestId, LabResult>>>({});
  const tabs = useRef<Partial<Record<TestId, HTMLButtonElement | null>>>({});

  // One unchanging "report my result" function per test, so a test's own
  // effects do not re-run every time another test reports.
  const reporters = useMemo(() => {
    const make = (id: TestId) => (result: LabResult) =>
      setResults((current) => (current[id]?.text === result.text && current[id]?.tone === result.tone ? current : { ...current, [id]: result }));
    return { exposure: make("exposure"), password: make("password"), domain: make("domain"), habits: make("habits") };
  }, []);

  function select(id: TestId, focus = false) {
    setParams({ test: id }, { replace: true });
    if (focus) tabs.current[id]?.focus();
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = ids.indexOf(active.id);
    const next =
      event.key === "Home" ? 0 : event.key === "End" ? ids.length - 1 : (index + (event.key === "ArrowLeft" ? -1 : 1) + ids.length) % ids.length;
    select(ids[next], true);
  }

  return (
    <div className="wrap">
      <PageIntro
        kicker="Security Lab"
        title="Test your own security"
        lede="Four live tests, about a minute each. See what any website can learn about you, whether your password is already in criminals' hands, whether your email address can be forged, and what to fix first."
      />
      <section aria-label="Security tests" className="library lab">
        <div aria-label="Tests" className="lab-tabs" role="tablist">
          {tests.map((test) => {
            const result = results[test.id];
            return (
              <button
                key={test.id}
                ref={(element) => {
                  tabs.current[test.id] = element;
                }}
                aria-controls={`lab-${test.id}`}
                aria-selected={active.id === test.id}
                className={`lab-tab${active.id === test.id ? " is-active" : ""}`}
                id={`lab-tab-${test.id}`}
                role="tab"
                tabIndex={active.id === test.id ? 0 : -1}
                type="button"
                onClick={() => select(test.id)}
                onKeyDown={onTabKey}
              >
                <span className="lab-tab__label">{test.label}</span>
                <span className={`lab-tab__result${result ? ` is-${result.tone}` : ""}`}>{result?.text ?? test.idle}</span>
              </button>
            );
          })}
        </div>

        {tests.map((test) => (
          <div key={test.id} aria-labelledby={`lab-tab-${test.id}`} hidden={active.id !== test.id} id={`lab-${test.id}`} role="tabpanel">
            {test.render(reporters[test.id])}
          </div>
        ))}

        <p className="lab-privacy">
          <b>What EstenLab keeps from this page: nothing.</b> The device read-out and the password sums happen in your own browser. A
          password is never sent; a domain check sends only the domain name. No account, no tracking, no saved results.
        </p>
      </section>
    </div>
  );
}
