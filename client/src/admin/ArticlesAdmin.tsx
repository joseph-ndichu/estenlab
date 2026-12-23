// ---------------------------------------------------------------------------
// admin/ArticlesAdmin.tsx - the Articles part of the admin page.
//
// Drop the article's Markdown file AND its pictures together. The page:
//   1. re-encodes and uploads each picture (see processPicture below)
//   2. reads the file's header into the form (title, summary, date, kind)
//   3. matches every picture the text names ("lookup.png") to the uploaded
//      file, and says which are missing or not used
//   4. shows a preview exactly as visitors will see it
// Then Publish (or Save as draft). Articles can be edited, given more
// pictures, unpublished or deleted later. Nothing is stored in the code.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { formatDate, paths } from "../lib/format";
import { AdminError, adminApi, type AdminArticle, type ArticleInput, type ArticlePicture } from "./adminApi";
import { linkPictures, pictureKey, readArticleFile } from "./articleFile";

const PICTURE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const PICTURE_MAX_MB = 10;
const PICTURE_WIDTH = 1200;

// The browser re-encodes each picture before it is uploaded: turned upright,
// at most 1200 px wide, and re-compressed, which also drops anything hidden
// in the file such as camera details and GPS location. (The Workers runtime
// has no image tools, so the VPS server's re-encoding moved here.) WebP when
// this browser can encode it, JPEG otherwise.
async function processPicture(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`"${file.name}" could not be read as a picture.`);
  }
  try {
    const scale = Math.min(1, PICTURE_WIDTH / (bitmap.width || 1));
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const webp = await canvas.convertToBlob({ type: "image/webp", quality: 0.82 }).catch(() => null);
    return webp ?? (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.82 }));
  } finally {
    bitmap.close();
  }
}

type Draft = {
  editing?: string; // the slug, when changing an article
  fileName?: string;
  values: ArticleInput & { tagText: string };
  pictures: Record<string, ArticlePicture>; // by lowercase file name
};

const today = () => new Date().toISOString().slice(0, 10);

export function ArticlesAdmin({ onFail }: { onFail: (reason: unknown) => void }) {
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<"" | "uploading" | "saving" | "previewing">("");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string; slug?: string } | null>(null);
  const [preview, setPreview] = useState<{ html: string; minutes: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const moreInput = useRef<HTMLInputElement | null>(null);

  const load = () =>
    adminApi
      .articles()
      .then((data) => setArticles(data.articles))
      .catch(onFail);
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function fail(reason: unknown) {
    if (reason instanceof AdminError && reason.status === 401) return onFail(reason);
    setMessage({ kind: "error", text: reason instanceof Error ? reason.message : "Something went wrong." });
  }

  // Upload pictures; returns them by lowercase name.
  async function uploadPictures(files: File[]): Promise<Record<string, ArticlePicture>> {
    const saved: Record<string, ArticlePicture> = {};
    for (const file of files) {
      if (!PICTURE_TYPES.includes(file.type)) throw new Error(`"${file.name}" is not a PNG, JPG or WebP picture.`);
      if (file.size > PICTURE_MAX_MB * 1024 * 1024) throw new Error(`"${file.name}" is larger than ${PICTURE_MAX_MB} MB.`);
      const processed = await processPicture(file);
      saved[pictureKey(file.name)] = await adminApi.uploadPicture(new File([processed], file.name, { type: processed.type }));
    }
    return saved;
  }

  // The .md file and its pictures, dropped or chosen together.
  async function handleFiles(list: FileList | null) {
    const files = [...(list ?? [])];
    if (!files.length) return;
    setMessage(null);
    setPreview(null);
    const markdown = files.find((file) => /\.(md|markdown|txt)$/i.test(file.name));
    const pictures = files.filter((file) => file !== markdown);
    if (!markdown && !draft) return setMessage({ kind: "error", text: "Include the article's .md file with its pictures." });
    setBusy("uploading");
    try {
      const saved = await uploadPictures(pictures);
      if (markdown) {
        const read = readArticleFile(await markdown.text());
        setDraft((current) => ({
          editing: current?.editing,
          fileName: markdown.name,
          pictures: { ...(current?.pictures ?? {}), ...saved },
          values: {
            title: read.title ?? current?.values.title ?? "",
            summary: read.summary ?? current?.values.summary ?? "",
            date: read.date ?? current?.values.date ?? today(),
            type: read.type ?? current?.values.type ?? "long",
            tags: read.tags ?? current?.values.tags ?? [],
            tagText: (read.tags ?? current?.values.tags ?? []).join(", "),
            status: read.status ?? "final",
            body: read.body,
          },
        }));
      } else {
        setDraft((current) => (current ? { ...current, pictures: { ...current.pictures, ...saved } } : current));
      }
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy("");
      if (fileInput.current) fileInput.current.value = "";
      if (moreInput.current) moreInput.current.value = "";
    }
  }

  async function edit(slug: string) {
    setMessage(null);
    setPreview(null);
    try {
      const { article, images } = await adminApi.article(slug);
      setDraft({
        editing: slug,
        pictures: Object.fromEntries(images.map((image) => [pictureKey(image.name), image])),
        values: { ...article, tagText: article.tags.join(", ") },
      });
      window.scrollTo({ top: 0 });
    } catch (reason) {
      fail(reason);
    }
  }

  async function remove(article: AdminArticle) {
    if (!window.confirm(`Delete "${article.title}" and its pictures? This cannot be undone.`)) return;
    try {
      await adminApi.removeArticle(article.slug);
      setMessage({ kind: "ok", text: `Deleted "${article.title}".` });
      void load();
    } catch (reason) {
      fail(reason);
    }
  }

  const linked = draft ? linkPictures(draft.values.body, draft.pictures) : null;
  const unused = draft ? Object.values(draft.pictures).filter((picture) => !linked!.used.has(picture.file)) : [];
  const set = (changes: Partial<Draft["values"]>) =>
    setDraft((current) => (current ? { ...current, values: { ...current.values, ...changes } } : current));
  const input = (status: "final" | "draft"): ArticleInput => ({
    title: draft!.values.title.trim(),
    summary: draft!.values.summary.trim(),
    date: draft!.values.date,
    type: draft!.values.type,
    tags: draft!.values.tagText.split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 8),
    status,
    body: linked!.body,
  });

  async function showPreview() {
    setBusy("previewing");
    try {
      setPreview(await adminApi.preview(linked!.body));
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy("");
    }
  }

  async function save(status: "final" | "draft") {
    if (!draft || !linked) return;
    if (linked.missing.length) {
      return setMessage({ kind: "error", text: `Add the missing pictures first: ${linked.missing.join(", ")}.` });
    }
    setBusy("saving");
    setMessage(null);
    try {
      const result = draft.editing ? await adminApi.updateArticle(draft.editing, input(status)) : await adminApi.createArticle(input(status));
      setMessage({
        kind: "ok",
        text: status === "final" ? (draft.editing ? "Changes published." : "Article published.") : "Saved as a draft. It is not on the website.",
        slug: status === "final" ? result.slug : undefined,
      });
      setDraft(null);
      setPreview(null);
      void load();
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy("");
    }
  }

  return (
    <section aria-labelledby="articles-title" className="section admin-articles">
      <div className="section__head">
        <h2 id="articles-title">{draft?.editing ? "Edit article" : "Add an article"}</h2>
      </div>

      {message && (
        <p className={message.kind === "ok" ? "admin-ok" : "admin-error"} role="status">
          {message.text} {message.slug && <Link to={paths.article(message.slug)}>View the article →</Link>}
        </p>
      )}

      {!draft ? (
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
            void handleFiles(event.dataTransfer.files);
          }}
        >
          <input
            ref={fileInput}
            multiple
            accept=".md,.markdown,.txt,image/png,image/jpeg,image/webp"
            className="visually-hidden"
            disabled={busy !== ""}
            type="file"
            onChange={(event) => void handleFiles(event.target.files)}
          />
          <span className="dropzone__title">
            {busy === "uploading" ? "Uploading the pictures…" : "Choose the article's .md file and its pictures, or drop them here"}
          </span>
          <span className="dropzone__hint">
            Select them all at once. Pictures: PNG, JPG or WebP, up to {PICTURE_MAX_MB} MB each. In the text, name a picture by its
            file name, e.g. ![DNS lookup](lookup.png "Figure 2").
          </span>
        </label>
      ) : (
        <form
          className="admin-card admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            void save("final");
          }}
        >
          {draft.fileName && (
            <p className="admin-found">
              <strong>{draft.fileName}</strong>: details filled in from the file. Please check before publishing.
            </p>
          )}

          <label className="field">
            <span>Title</span>
            <input required minLength={3} maxLength={160} value={draft.values.title} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <label className="field">
            <span>Summary (one or two sentences, shown on the card)</span>
            <textarea required minLength={10} maxLength={300} rows={2} value={draft.values.summary} onChange={(e) => set({ summary: e.target.value })} />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Kind</span>
              <select value={draft.values.type} onChange={(e) => set({ type: e.target.value as "tip" | "long" })}>
                <option value="tip">Quick tip</option>
                <option value="long">Long read</option>
              </select>
            </label>
            <label className="field">
              <span>Date</span>
              <input required type="date" value={draft.values.date} onChange={(e) => set({ date: e.target.value })} />
            </label>
            <label className="field">
              <span>Tags (separated by commas)</span>
              <input maxLength={200} value={draft.values.tagText} onChange={(e) => set({ tagText: e.target.value })} />
            </label>
          </div>

          <div className="admin-pictures">
            <p className="admin-pictures__title">
              Pictures: {linked!.used.size} in the text
              {linked!.missing.length > 0 && <span className="admin-pictures__bad"> · missing: {linked!.missing.join(", ")}</span>}
              {unused.length > 0 && <span className="admin-pictures__warn"> · not used: {unused.map((picture) => picture.name).join(", ")}</span>}
            </p>
            <label className="btn btn--small">
              Add pictures
              <input
                ref={moreInput}
                multiple
                accept="image/png,image/jpeg,image/webp,.md,.markdown"
                className="visually-hidden"
                type="file"
                onChange={(event) => void handleFiles(event.target.files)}
              />
            </label>
            {busy === "uploading" && <span className="admin-pictures__note">Uploading…</span>}
          </div>

          <label className="field">
            <span>Text (Markdown). Small fixes can be made here; to replace it, add a new .md file above.</span>
            <textarea className="admin-markdown" required rows={14} value={draft.values.body} onChange={(e) => set({ body: e.target.value })} />
          </label>

          <div className="admin-actions">
            <button className="btn btn--solid" disabled={busy !== ""} type="submit">
              {busy === "saving" ? "Saving…" : "Publish"}
            </button>
            <button className="btn" disabled={busy !== ""} type="button" onClick={() => void save("draft")}>
              Save as draft
            </button>
            <button className="btn" disabled={busy !== ""} type="button" onClick={() => void showPreview()}>
              {busy === "previewing" ? "Preparing…" : "Preview"}
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => {
                setDraft(null);
                setPreview(null);
              }}
            >
              Cancel
            </button>
          </div>

          {preview && (
            <div className="admin-preview">
              <p className="admin-preview__label">Preview · {preview.minutes} min read</p>
              <h3 className="article__title">{draft.values.title}</h3>
              <p className="article__summary">{draft.values.summary}</p>
              {/* Safe HTML from the server's own Markdown converter. */}
              <div className="article__body" dangerouslySetInnerHTML={{ __html: preview.html }} />
            </div>
          )}
        </form>
      )}

      <div className="section__head admin-articles__list-head">
        <h2>Articles ({articles.length})</h2>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Kind</th>
              <th>Date</th>
              <th>Status</th>
              <th>
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {articles.map((article) => (
              <tr key={article.slug}>
                <td>{article.status === "final" ? <Link to={paths.article(article.slug)}>{article.title}</Link> : article.title}</td>
                <td>{article.type === "tip" ? "Quick tip" : "Long read"}</td>
                <td>{formatDate(article.published_on)}</td>
                <td>{article.status === "draft" ? "Draft" : "Published"}</td>
                <td className="admin-table__actions">
                  <button className="btn btn--small" type="button" onClick={() => void edit(article.slug)}>
                    Edit
                  </button>
                  <button className="btn btn--small" type="button" onClick={() => void remove(article)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
