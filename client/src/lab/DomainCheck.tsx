// ---------------------------------------------------------------------------
// lab/DomainCheck.tsx - "Email & website": can anyone send email in this
// domain's name, and how well is its website's front door locked?
//
// The visitor types an email address, a web address or a domain. Only the
// domain is sent to our server (the part before "@" never leaves the page).
// The server reads public DNS records and the site's response headers
// (server/src/lab) and answers with clear findings.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { cleanDomain, type DomainReport, type Finding } from "../../../shared/lab";
import { ApiError } from "../lib/api";
import { labApi, type LabResult } from "./labApi";

// Mail services shared by millions: the result describes the provider.
const SHARED_MAIL = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "ymail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "icloud.com", "me.com",
  "proton.me", "protonmail.com", "aol.com", "zoho.com", "gmx.com", "yandex.com", "mail.com",
]);

const STATUS_WORD: Record<Finding["status"], string> = { good: "Good", warn: "Weak", bad: "Problem", info: "Note" };

const ANSWER = {
  open: { word: "Yes.", tone: "bad", strip: "Email can be forged" },
  partial: { word: "Often, yes.", tone: "warn", strip: "Email partly protected" },
  protected: { word: "No.", tone: "good", strip: "Email protected" },
  "no-mail": { word: "No.", tone: "good", strip: "Email protected" },
} as const;

function Findings({ items }: { items: Finding[] }) {
  return (
    <ul className="lab-findings">
      {items.map((finding) => (
        <li key={finding.id} className={`lab-finding is-${finding.status}`}>
          <p className="lab-finding__head">
            <span className="lab-finding__status">{STATUS_WORD[finding.status]}</span>
            <span className="lab-finding__label">{finding.label}</span>
          </p>
          <p className="lab-finding__summary">{finding.summary}</p>
          <details>
            <summary>{finding.fix ? "What this means, and the fix" : "What this means"}</summary>
            <p>{finding.detail}</p>
            {finding.fix && (
              <p>
                <b>Fix:</b> {finding.fix}
              </p>
            )}
            {finding.evidence && <code className="lab-finding__evidence">{finding.evidence}</code>}
          </details>
        </li>
      ))}
    </ul>
  );
}

type State = { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "done"; report: DomainReport };

export function DomainCheck({ onResult }: { onResult: (result: LabResult) => void }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const request = useRef<AbortController | null>(null);
  const domain = cleanDomain(text);

  useEffect(() => () => request.current?.abort(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!domain) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState({ status: "loading" });
    try {
      const report = await labApi.domain(domain, controller.signal);
      if (controller.signal.aborted) return;
      setState({ status: "done", report });
      onResult({ tone: ANSWER[report.email.verdict].tone, text: ANSWER[report.email.verdict].strip });
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({
        status: "error",
        message: error instanceof ApiError ? error.message : "Could not reach the server. Please try again in a moment.",
      });
    }
  }

  const report = state.status === "done" ? state.report : null;
  const answer = report ? ANSWER[report.email.verdict] : null;

  return (
    <div className="lab-panel">
      <h2 className="lab-headline">Can someone send email pretending to be you?</h2>
      <p className="lab-lede">
        Email was designed without a way to prove who sent a message. Unless a domain publishes two small records, anyone can put its
        name in the “From” line: the trick behind most fake-invoice and “the boss needs a favour” scams. Enter your work email or your
        organisation’s website to see where you stand.
      </p>

      <form className="lab-entry" onSubmit={submit}>
        <label className="field lab-entry__field">
          <span>Email address or website</span>
          <input
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            inputMode="email"
            maxLength={320}
            placeholder="you@yourcompany.co.ke"
            spellCheck={false}
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <button className="btn btn--solid" disabled={!domain || state.status === "loading"} type="submit">
          {state.status === "loading" ? "Checking…" : "Run the check"}
        </button>
      </form>
      <p className="lab-note">
        {domain ? (
          <>
            We will check <b>{domain}</b>. Only that name is sent; anything before the @ stays on your device.
          </>
        ) : text.trim() ? (
          "That does not look like a domain yet. Try something like yourcompany.co.ke."
        ) : (
          "The check reads public records and the site's front page, exactly as any visitor's browser does. Nothing is changed and nothing is stored."
        )}
      </p>

      <div aria-live="polite">
        {state.status === "loading" && <p className="lab-kicker lab-working">Reading public records for {domain}</p>}
        {state.status === "error" && <p className="lab-error">{state.message}</p>}

        {report && answer && (
          <>
            <section aria-label="Email forgery" className={`lab-result is-${answer.tone}`}>
              <p className="lab-kicker">Can someone send email as {report.domain}?</p>
              <p className="lab-result__big">{answer.word}</p>
              <p>{report.email.headline}</p>
              {SHARED_MAIL.has(report.domain) && (
                <p className="lab-note">
                  {report.domain} is a mail service shared by millions, so this result describes the provider, not you. If your
                  organisation has its own domain, test that one.
                </p>
              )}
              <Findings items={report.email.findings} />
            </section>

            <section aria-label="Website" className={`lab-result is-${report.website.grade ? (report.website.grade <= "B" ? "good" : report.website.grade === "F" ? "bad" : "warn") : "info"}`}>
              <p className="lab-kicker">The website at {report.website.host}</p>
              {report.website.reachable ? (
                <>
                  <p className="lab-result__big">Grade {report.website.grade}</p>
                  <p>{report.website.headline}</p>
                  <Findings items={report.website.findings} />
                </>
              ) : (
                <>
                  <p className="lab-result__big">No secure website found</p>
                  <p>{report.website.headline}</p>
                </>
              )}
            </section>

            <div className="about-card lab-advice">
              <h3>Not yours to fix?</h3>
              <p>
                These are settings on the domain, not on your computer. Send this page’s findings to whoever looks after it: your IT
                person, web designer or hosting company. Each fix above is a line or two of configuration.
              </p>
              <p className="game-actions">
                <Link className="btn" to="/contact">
                  Ask EstenLab to help
                </Link>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
