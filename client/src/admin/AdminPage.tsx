// ---------------------------------------------------------------------------
// admin/AdminPage.tsx - the private admin page (/admin).
//
//   1. sign in
//   2. "Add a report": choose or drop a PDF. While it uploads, the browser
//      reads it and fills in the form (admin/extract.ts)
//   3. check the few essential fields, then Publish
//   4. "Reports": every report; uploaded ones can be edited or removed
//
// Loaded on demand, so visitors never download this code. Not in the menu,
// and never shown to search engines.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { pageMeta } from "../../../shared/seo";
import { PageIntro } from "../components/Library";
import { formatDate, paths } from "../lib/format";
import { refreshCategories } from "../lib/useCategories";
import { useMeta } from "../lib/useMeta";
import { AdminError, adminApi, type AdminCategory, type AdminReport, type ReportInput } from "./adminApi";
import { ArticlesAdmin } from "./ArticlesAdmin";
import { extractReport } from "./extract";
import { pdfProblem } from "./pdfCheck";

const meta = pageMeta("admin", "/admin", { noindex: true });
// Used until /options answers with the server's UPLOAD_MAX_MB setting.
const DEFAULT_MAX_MB = 25;

type Draft = ReportInput & { uploadId?: string; editing?: string; found: string[]; fileName?: string };

export default function AdminPage() {
  useMeta(meta);
  const [state, setState] = useState<"checking" | "off" | "signed-out" | "signed-in">("checking");
  const [username, setUsername] = useState("");
  const [expired, setExpired] = useState(false); // signed out by the 30-minute rule

  useEffect(() => {
    adminApi
      .session()
      .then((data) => {
        setUsername(data.username);
        setState("signed-in");
      })
      .catch((error: unknown) => setState(error instanceof AdminError && error.status === 404 ? "off" : "signed-out"));
  }, []);

  return (
    <div className="wrap admin">
      <PageIntro kicker="Admin" title="Manage the library" lede="Add reports and articles; the details fill themselves in." />
      {state === "checking" && <p className="empty">Checking…</p>}
      {state === "off" && (
        <p className="empty">The admin page is switched off on this server (ADMIN_DATABASE_URL is not set).</p>
      )}
      {state === "signed-out" && (
        <SignIn
          expired={expired}
          onSignedIn={(name) => {
            setUsername(name);
            setExpired(false);
            setState("signed-in");
          }}
        />
      )}
      {state === "signed-in" && (
        <Dashboard
          username={username}
          onSignedOut={(timedOut) => {
            setExpired(timedOut);
            setState("signed-out");
          }}
        />
      )}
    </div>
  );
}

// ---- Signing in -----------------------------------------------------------------

function SignIn({ expired, onSignedIn }: { expired: boolean; onSignedIn: (username: string) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const data = await adminApi.login(String(form.get("username") ?? ""), String(form.get("password") ?? ""));
      onSignedIn(data.username);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-card admin-signin" onSubmit={submit}>
      <h2>Sign in</h2>
      {expired && (
        <p className="admin-note" role="status">
          You were signed out after 30 minutes without activity. Please sign in again.
        </p>
      )}
      <label className="field">
        <span>Username</span>
        <input autoComplete="username" name="username" required maxLength={40} />
      </label>
      <label className="field">
        <span>Password</span>
        <input autoComplete="current-password" name="password" required type="password" maxLength={200} />
      </label>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn--solid" disabled={busy} type="submit">
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

// ---- The dashboard ----------------------------------------------------------------

function Dashboard({ username, onSignedOut }: { username: string; onSignedOut: (timedOut: boolean) => void }) {
  // Two tabs, Reports and Articles; the chosen one is in the address (?tab=articles).
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "articles" ? "articles" : "reports";
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [stage, setStage] = useState<"idle" | "reading" | "saving">("idle");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string; slug?: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [maxMb, setMaxMb] = useState(DEFAULT_MAX_MB);
  const fileInput = useRef<HTMLInputElement | null>(null);

  // A signed-out answer anywhere (e.g. the session expired) returns to sign-in.
  function fail(reason: unknown) {
    if (reason instanceof AdminError && reason.status === 401) return onSignedOut(true);
    setMessage({ kind: "error", text: reason instanceof Error ? reason.message : "Something went wrong." });
  }

  // The admin's own list, and the site-wide category counts (so Research
  // shows the right numbers straight after a change).
  const loadReports = () => {
    refreshCategories();
    return adminApi.reports().then((data) => setReports(data.reports)).catch(fail);
  };

  useEffect(() => {
    adminApi
      .options()
      .then((data) => {
        setCategories(data.categories);
        setTypes(data.types);
        setMaxMb(data.uploadMaxMb);
      })
      .catch(fail);
    void loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A PDF was chosen: upload it and read it at the same time.
  async function handleFile(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return setMessage({ kind: "error", text: "Please choose a PDF file." });
    }
    if (file.size > maxMb * 1024 * 1024) {
      return setMessage({ kind: "error", text: `The PDF is larger than ${maxMb} MB. Please compress it and try again.` });
    }
    setStage("reading");
    try {
      // The deep PDF check runs here in the browser (see pdfCheck.ts): the
      // free Workers plan cannot scan a whole document.
      const buffer = await file.arrayBuffer();
      const problem = await pdfProblem(new Uint8Array(buffer));
      if (problem) return setMessage({ kind: "error", text: problem });
      const [upload, details] = await Promise.all([
        adminApi.upload(file),
        extractReport(buffer, categories).catch(() => null),
      ]);
      setDraft({
        uploadId: upload.uploadId,
        fileName: file.name,
        title: details?.title || file.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " "),
        category: details?.category ?? "",
        type: details?.type ?? "Technical Report",
        published: details?.published ?? new Date().toISOString().slice(0, 10),
        abstract: details?.abstract ?? "",
        status: "final",
        keywords: details?.keywords ?? [],
        contents: details?.contents ?? [],
        found: details?.found ?? [],
      });
    } catch (reason) {
      fail(reason);
    } finally {
      setStage("idle");
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  // Edit an uploaded report: load its full details (drafts too, never a
  // cached copy) from the admin API.
  async function edit(slug: string) {
    setMessage(null);
    try {
      const { report, sections } = await adminApi.report(slug);
      setDraft({
        editing: slug,
        title: report.title,
        category: report.category_slug,
        type: report.document_type,
        published: report.published_on,
        abstract: report.abstract,
        status: report.status,
        keywords: report.keywords,
        contents: sections,
        found: [],
      });
      window.scrollTo({ top: 0 });
    } catch (reason) {
      fail(reason);
    }
  }

  async function remove(report: AdminReport) {
    if (!window.confirm(`Remove "${report.title}" and its PDF from the site? This cannot be undone.`)) return;
    try {
      await adminApi.remove(report.slug);
      setMessage({ kind: "ok", text: `Removed "${report.title}".` });
      void loadReports();
    } catch (reason) {
      fail(reason);
    }
  }

  async function save(input: ReportInput) {
    if (!draft) return;
    setStage("saving");
    setMessage(null);
    try {
      const result = draft.editing
        ? await adminApi.update(draft.editing, input)
        : await adminApi.create({ ...input, uploadId: draft.uploadId! });
      const published = input.status === "final";
      setMessage({
        kind: "ok",
        text: draft.editing ? "Changes saved." : published ? "Report published." : "Draft saved. It is not on the website yet.",
        slug: published ? result.slug : undefined,
      });
      setDraft(null);
      void loadReports();
      adminApi.options().then((data) => setTypes(data.types)).catch(() => {});
    } catch (reason) {
      fail(reason);
    } finally {
      setStage("idle");
    }
  }

  return (
    <>
      <p className="admin-bar">
        Signed in as <strong>{username}</strong>
        <button className="btn btn--small" type="button" onClick={() => adminApi.logout().finally(() => onSignedOut(false))}>
          Sign out
        </button>
      </p>

      <div aria-label="Manage" className="admin-tabs" role="tablist">
        {(
          [
            ["reports", "Reports"],
            ["articles", "Articles"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            aria-controls={`admin-${id}`}
            aria-selected={tab === id}
            className="admin-tab"
            id={`admin-tab-${id}`}
            role="tab"
            type="button"
            onClick={() => setParams(id === "reports" ? {} : { tab: id }, { replace: true })}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "articles" ? (
        <div aria-labelledby="admin-tab-articles" id="admin-articles" role="tabpanel">
          <ArticlesAdmin onFail={fail} />
        </div>
      ) : (
        <div aria-labelledby="admin-tab-reports" id="admin-reports" role="tabpanel">
          {message && (
            <p className={message.kind === "ok" ? "admin-ok" : "admin-error"} role="status">
              {message.text}{" "}
              {message.slug && <Link to={paths.report(message.slug)}>View the report →</Link>}
            </p>
          )}

          <section aria-labelledby="add-title" className="section">
            <div className="section__head">
              <h2 id="add-title">{draft?.editing ? "Edit report" : "Add a report"}</h2>
            </div>
            {draft ? (
              <ReportForm
                draft={draft}
                categories={categories}
                types={types}
                saving={stage === "saving"}
                onSave={save}
                onCancel={() => setDraft(null)}
              />
            ) : (
              <label
                className={`dropzone${dragging ? " is-dragging" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  void handleFile(event.dataTransfer.files[0]);
                }}
              >
                <input
                  ref={fileInput}
                  accept="application/pdf,.pdf"
                  className="visually-hidden"
                  disabled={stage !== "idle"}
                  type="file"
                  onChange={(event) => void handleFile(event.target.files?.[0])}
                />
                <span className="dropzone__title">
                  {stage === "reading" ? "Uploading and reading the PDF…" : "Choose a PDF, or drop it here"}
                </span>
                <span className="dropzone__hint">
                  Up to {maxMb} MB. The title, summary, date, type, category and contents are filled in for you.
                </span>
              </label>
            )}
          </section>

          <section aria-labelledby="reports-title" className="section">
            <div className="section__head">
              <h2 id="reports-title">Reports ({reports.length})</h2>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report) => (
                    <tr key={report.slug}>
                      <td>
                        {report.status === "final" ? <Link to={paths.report(report.slug)}>{report.title}</Link> : report.title}
                        <span className="admin-table__type">{report.document_type}</span>
                      </td>
                      <td>{report.category_name}</td>
                      <td>{formatDate(report.published_on)}</td>
                      <td>{report.status === "draft" ? "Draft" : "Published"}</td>
                      <td className="admin-table__actions">
                        {report.source === "admin" ? (
                          <>
                            <button className="btn btn--small" type="button" onClick={() => void edit(report.slug)}>
                              Edit
                            </button>
                            <button className="btn btn--small" type="button" onClick={() => void remove(report)}>
                              Remove
                            </button>
                          </>
                        ) : (
                          <span className="admin-table__note" title="Managed in content/reports/ on the server">
                            Content file
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

// ---- The form: only the essential fields ------------------------------------------

function ReportForm(props: {
  draft: Draft;
  categories: AdminCategory[];
  types: string[];
  saving: boolean;
  onSave: (input: ReportInput) => void;
  onCancel: () => void;
}) {
  const { draft } = props;
  const [values, setValues] = useState(draft);
  const set = (changes: Partial<Draft>) => setValues((current) => ({ ...current, ...changes }));

  return (
    <form
      className="admin-card admin-form"
      onSubmit={(event) => {
        event.preventDefault();
        props.onSave({
          title: values.title.trim(),
          category: values.category,
          type: values.type.trim(),
          published: values.published,
          abstract: values.abstract.trim(),
          status: values.status,
          keywords: values.keywords,
          contents: values.contents,
        });
      }}
    >
      {draft.fileName && (
        <p className="admin-found">
          <strong>{draft.fileName}</strong>
          {draft.found.length
            ? `: filled in from the PDF: ${draft.found.join(", ")}. Please check before publishing.`
            : ": nothing could be read automatically; please fill in the details."}
        </p>
      )}

      <label className="field">
        <span>Title</span>
        <input required minLength={5} maxLength={250} value={values.title} onChange={(e) => set({ title: e.target.value })} />
      </label>

      <div className="field-row">
        <label className="field">
          <span>Category</span>
          <select required value={values.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">Choose a category…</option>
            {props.categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Type</span>
          <input
            list="admin-types"
            required
            maxLength={60}
            value={values.type}
            onChange={(e) => set({ type: e.target.value })}
          />
          <datalist id="admin-types">
            {props.types.map((type) => (
              <option key={type} value={type} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Published</span>
          <input required type="date" value={values.published} onChange={(e) => set({ published: e.target.value })} />
        </label>
      </div>

      <label className="field">
        <span>Summary (abstract)</span>
        <textarea maxLength={4000} rows={6} value={values.abstract} onChange={(e) => set({ abstract: e.target.value })} />
      </label>

      <fieldset className="field field--inline">
        <legend>Status</legend>
        <label>
          <input checked={values.status === "final"} name="status" type="radio" onChange={() => set({ status: "final" })} />{" "}
          Published
        </label>
        <label>
          <input checked={values.status === "draft"} name="status" type="radio" onChange={() => set({ status: "draft" })} />{" "}
          Draft (only visible here, not on the website)
        </label>
      </fieldset>

      {(values.keywords.length > 0 || values.contents.length > 0) && (
        <details className="admin-auto">
          <summary>Detected automatically: {values.keywords.length} keywords, {values.contents.length} contents entries</summary>
          {values.keywords.length > 0 && <p>Keywords: {values.keywords.join(", ")}</p>}
          {values.contents.length > 0 && (
            <ol>
              {values.contents.map((section, index) => (
                <li key={index}>
                  {section.title}
                  {section.page ? `, page ${section.page}` : ""}
                </li>
              ))}
            </ol>
          )}
        </details>
      )}

      <div className="admin-actions">
        <button className="btn btn--solid" disabled={props.saving} type="submit">
          {props.saving ? "Saving…" : draft.editing ? "Save changes" : "Publish report"}
        </button>
        <button className="btn" disabled={props.saving} type="button" onClick={props.onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
