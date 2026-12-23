// ---------------------------------------------------------------------------
// reader/pdfEngine.ts - the in-page PDF reader engine (v1's js/viewer.js and
// js/document-contents.js), built on pdf.js.
//
//   * renders only the pages near the one being read (5 ahead, 3 behind)
//     and frees the rest, so long reports do not exhaust a phone's memory
//   * fit-to-width, zoom 40%-400%, sharp on high-density screens
//   * a selectable, searchable text layer: find with match-case,
//     previous/next and highlights (up to 3,000 hits)
//   * the contents list: a page number from the database wins, otherwise the
//     title is matched to the PDF's own bookmarks (never guessed)
//
// Safe by configuration: no XFA forms, no WebAssembly, and the worker,
// fonts, character maps and colour profiles all load from our own origin.
// ---------------------------------------------------------------------------

import { getDocument, GlobalWorkerOptions, TextLayer, type PDFDocumentProxy, type RenderTask } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { ReportSection } from "../lib/types";

GlobalWorkerOptions.workerSrc = workerUrl;

const RENDER_AHEAD = 5;
const RENDER_BEHIND = 3;
const MAX_HITS = 3000;
export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 4;

export type ResolvedSection = { title: string; page: number };

export type ReaderState = {
  status: "loading" | "ready" | "error";
  message: string; // status-bar text
  isError: boolean;
  page: number;
  total: number;
  zoom: number;
  hits: number;
  currentHit: number;
  sections: ResolvedSection[];
};

type PageRecord = {
  element: HTMLDivElement;
  canvas: HTMLCanvasElement;
  textLayer: HTMLDivElement;
  version: number; // bumps whenever a render is started or cancelled
  rendered: boolean;
  rendering: boolean;
  renderTask: RenderTask | null;
  textTask: TextLayer | null;
  renderPromise: Promise<void> | null;
  textDivs: HTMLElement[];
};

type TextPage = { strings: string[]; offsets: number[]; text: string };
type Hit = { pageIndex: number; items: number[] };
type OutlineItem = { title: string; dest: unknown; items?: OutlineItem[] };

function normaliseTitle(title: string): string {
  return String(title).toLowerCase().replace(/[^\w\s-]+/g, "").replace(/\s+/g, " ").trim();
}

function flatten(items: OutlineItem[] | null | undefined): OutlineItem[] {
  return (items ?? []).flatMap((item) => [item, ...flatten(item.items)]);
}

export class PdfEngine {
  private pdf: PDFDocumentProxy | null = null;
  private loadingTask: ReturnType<typeof getDocument> | null = null;
  private pages: PageRecord[] = [];
  private sizes: Array<{ width: number; height: number }> = [];
  private textIndex: Array<TextPage | undefined> = [];
  private hitList: Hit[] = [];
  private query = "";
  private matchCase = false;
  private scale = 1;
  private fitScale = 1;
  private busy = false;
  private destroyed = false;
  private scrollFrame = 0;
  private readonly onScroll = () => this.handleScroll();

  state: ReaderState = {
    status: "loading",
    message: "Loading document…",
    isError: false,
    page: 1,
    total: 0,
    zoom: 1,
    hits: 0,
    currentHit: -1,
    sections: [],
  };

  constructor(
    private readonly url: string,
    private readonly viewport: HTMLElement,
    private readonly container: HTMLElement,
    private readonly sections: ReportSection[],
    private readonly onChange: (state: ReaderState) => void,
  ) {
    viewport.addEventListener("scroll", this.onScroll, { passive: true });
  }

  private update(partial: Partial<ReaderState>) {
    if (this.destroyed) return;
    this.state = { ...this.state, ...partial };
    this.onChange(this.state);
  }

  private showStatus() {
    const { page, total, zoom } = this.state;
    this.update({ message: `Page ${page} of ${total} · ${Math.round(zoom * 100)}%`, isError: false });
  }

  // ---- Loading --------------------------------------------------------------

  async load(): Promise<void> {
    this.update({ status: "loading", message: "Loading document…", isError: false });
    try {
      this.loadingTask = getDocument({
        url: this.url,
        enableXfa: false,
        useWasm: false,
        withCredentials: false,
        cMapUrl: "/pdfjs/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "/pdfjs/standard_fonts/",
        iccUrl: "/pdfjs/iccs/",
      });
      this.loadingTask.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
        if (total) this.update({ message: `Loading document… ${Math.round((loaded / total) * 100)}%` });
      };
      this.pdf = await this.loadingTask.promise;
      if (this.destroyed) return;

      // Only page 1 is measured before the reader appears; every other page
      // starts at its size and is corrected while the search text is read
      // (measuring all pages first made long PDFs slow to open).
      const total = this.pdf.numPages;
      const first = (await this.pdf.getPage(1)).getViewport({ scale: 1 });
      if (this.destroyed) return;
      this.sizes = Array.from({ length: total }, () => ({ width: first.width, height: first.height }));
      this.fitScale = this.calculateFitScale();
      this.scale = this.fitScale;
      this.createPages(total);
      this.update({ status: "ready", total, zoom: 1, page: 1 });
      this.goToPage(1, false);
      await this.renderWindow(0);
      this.update({ sections: await this.resolveSections() });
      await this.buildTextIndex();
      this.showStatus();
    } catch (error) {
      if (this.destroyed) return;
      if (import.meta.env.DEV) console.warn("PDF loading failed:", error);
      this.update({
        status: "error",
        isError: true,
        message: "This document could not be opened. Try again or open it in your browser.",
      });
    }
  }

  private calculateFitScale(): number {
    const width = this.sizes[0]?.width || 612;
    return Math.min(1.6, Math.min(920, Math.max(120, this.viewport.clientWidth - 32)) / width);
  }

  private createPages(total: number) {
    this.container.replaceChildren();
    this.pages = [];
    for (let index = 0; index < total; index++) {
      const element = document.createElement("div");
      element.className = "pdf-page";
      element.dataset.page = String(index + 1);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 0;
      const textLayer = document.createElement("div");
      textLayer.className = "pdf-textlayer";
      element.append(canvas, textLayer);
      this.container.appendChild(element);
      this.pages.push({
        element, canvas, textLayer, version: 0, rendered: false, rendering: false,
        renderTask: null, textTask: null, renderPromise: null, textDivs: [],
      });
    }
    this.updatePageSizes();
  }

  private updatePageSizes() {
    this.pages.forEach((_page, index) => this.sizePage(index));
  }

  private sizePage(index: number) {
    const { width, height } = this.sizes[index];
    const element = this.pages[index].element;
    element.style.width = `${Math.floor(width * this.scale)}px`;
    element.style.maxWidth = "none";
    element.style.aspectRatio = `${width} / ${height}`;
  }

  // A page turned out to be a different size than first assumed. Pages above
  // the screen keep the view still by moving the scroll position with them.
  private correctPageSize(index: number, width: number, height: number) {
    const known = this.sizes[index];
    if (!known || (Math.abs(known.width - width) < 0.5 && Math.abs(known.height - height) < 0.5)) return;
    const element = this.pages[index]?.element;
    if (!element) return;
    const before = element.offsetHeight;
    const above = element.offsetTop + before <= this.viewport.scrollTop;
    this.sizes[index] = { width, height };
    this.sizePage(index);
    if (above) this.viewport.scrollTop += element.offsetHeight - before;
  }

  // ---- Rendering --------------------------------------------------------------

  private clearPage(index: number) {
    const page = this.pages[index];
    page.version++;
    page.renderTask?.cancel();
    page.textTask?.cancel();
    page.renderTask = page.textTask = page.renderPromise = null;
    page.rendered = page.rendering = false;
    page.canvas.width = page.canvas.height = 0;
    page.canvas.style.width = page.canvas.style.height = "";
    page.textLayer.replaceChildren();
    page.textDivs = [];
  }

  private renderPage(index: number): Promise<void> {
    const record = this.pages[index];
    if (!record || record.rendered) return Promise.resolve();
    if (record.rendering && record.renderPromise) return record.renderPromise;
    record.rendering = true;
    record.element.classList.remove("page-failed");
    const version = ++record.version;
    record.renderPromise = this.drawPage(index, record, version);
    return record.renderPromise;
  }

  private async drawPage(index: number, record: PageRecord, version: number) {
    try {
      const page = await this.pdf!.getPage(index + 1);
      if (version !== record.version) return;
      const viewport = page.getViewport({ scale: this.scale });
      const ratio = Math.min(window.devicePixelRatio || 1, 2); // sharp, but bounded memory
      record.canvas.width = Math.floor(viewport.width * ratio);
      record.canvas.height = Math.floor(viewport.height * ratio);
      record.canvas.style.width = `${Math.floor(viewport.width)}px`;
      record.canvas.style.height = `${Math.floor(viewport.height)}px`;
      record.renderTask = page.render({
        canvas: record.canvas,
        viewport,
        transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
      });
      await record.renderTask.promise;
      if (version !== record.version) return;

      record.textLayer.replaceChildren();
      record.textLayer.style.setProperty("--scale-factor", String(viewport.scale));
      record.textLayer.style.setProperty("--total-scale-factor", String(viewport.scale));
      record.textTask = new TextLayer({ textContentSource: page.streamTextContent(), container: record.textLayer, viewport });
      await record.textTask.render();
      if (version !== record.version) return;
      record.textDivs = record.textTask.textDivs as HTMLElement[];
      record.rendered = true;
      this.applyPageHighlights(index);
    } catch (error) {
      const name = (error as { name?: string })?.name;
      if (version !== record.version || name === "RenderingCancelledException" || name === "AbortException") return;
      record.element.classList.add("page-failed");
      this.update({ message: `Page ${index + 1} could not be rendered.`, isError: true });
    } finally {
      if (version === record.version) {
        record.rendering = false;
        record.renderPromise = null;
      }
    }
  }

  private renderWindow(center: number): Promise<unknown> {
    const jobs: Array<Promise<void>> = [];
    this.pages.forEach((page, index) => {
      if (index >= center - RENDER_BEHIND && index <= center + RENDER_AHEAD) jobs.push(this.renderPage(index));
      else if (page.rendered || page.rendering) this.clearPage(index);
    });
    return Promise.all(jobs);
  }

  // ---- Navigation -------------------------------------------------------------

  private setPage(page: number) {
    this.update({ page });
    this.showStatus();
  }

  goToPage(number: number, smooth = true) {
    if (!this.pages.length) return;
    const index = Math.max(0, Math.min(this.pages.length - 1, number - 1));
    const animate =
      smooth && Math.abs(index + 1 - this.state.page) <= 2 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    void this.renderWindow(index);
    this.setPage(index + 1);
    this.viewport.scrollTo({ top: Math.max(0, this.pages[index].element.offsetTop - 16), behavior: animate ? "smooth" : "auto" });
  }

  // Briefly outline a page (used when a contents entry is chosen).
  flashPage(number: number) {
    const element = this.pages[number - 1]?.element;
    if (!element) return;
    element.classList.add("pdf-page--flash");
    setTimeout(() => element.classList.remove("pdf-page--flash"), 1400);
  }

  private handleScroll() {
    if (this.scrollFrame || this.busy || !this.pages.length) return;
    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = 0;
      const top = this.viewport.scrollTop;
      const bottom = top + this.viewport.clientHeight;
      let index = this.state.page - 1;
      let best = 0;
      // The most visible page wins; a tie keeps the page a control chose.
      this.pages.forEach((page, pageIndex) => {
        const pageTop = page.element.offsetTop;
        const height = page.element.offsetHeight;
        const visible = Math.max(0, Math.min(bottom, pageTop + height) - Math.max(top, pageTop));
        const ratio = visible / Math.min(height, this.viewport.clientHeight);
        if (ratio > best + 0.001 || (Math.abs(ratio - best) < 0.001 && pageIndex === this.state.page - 1)) {
          best = ratio;
          index = pageIndex;
        }
      });
      if (index !== this.state.page - 1) {
        this.setPage(index + 1);
        void this.renderWindow(index);
      }
    });
  }

  // ---- Zoom -----------------------------------------------------------------

  async zoom(factor: number) {
    if (!this.pdf || !this.pages.length || this.busy) return;
    const current = this.state.page;
    this.busy = true;
    try {
      const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, factor));
      this.scale = this.fitScale * zoom;
      this.update({ zoom });
      this.pages.forEach((_page, index) => this.clearPage(index));
      this.updatePageSizes();
      await this.renderWindow(current - 1);
      this.goToPage(current, false);
    } finally {
      this.busy = false;
    }
  }

  // The window was resized: refit while at 100%.
  refit() {
    if (!this.pdf || !this.sizes.length || this.state.zoom !== 1) return;
    this.fitScale = this.calculateFitScale();
    void this.zoom(1);
  }

  // ---- Contents ---------------------------------------------------------------

  private async resolveSections(): Promise<ResolvedSection[]> {
    if (!this.pdf || !this.sections.length) return [];
    let outline: OutlineItem[] = [];
    try {
      outline = flatten((await this.pdf.getOutline()) as OutlineItem[]);
    } catch {
      /* Configured page numbers still work. */
    }
    const resolved: ResolvedSection[] = [];
    for (const section of this.sections) {
      let page: number | null = null;
      if (section.page && section.page > 0) {
        page = Math.min(this.pdf.numPages, Math.max(1, Math.floor(section.page)));
      } else {
        const title = normaliseTitle(section.title);
        const bookmark =
          outline.find((item) => normaliseTitle(item.title) === title) ??
          outline.find((item) => {
            const candidate = normaliseTitle(item.title);
            return title && candidate && (candidate.startsWith(title) || title.startsWith(candidate));
          });
        if (bookmark) {
          try {
            const destination = typeof bookmark.dest === "string" ? await this.pdf.getDestination(bookmark.dest) : bookmark.dest;
            const reference = Array.isArray(destination) ? destination[0] : destination;
            if (Number.isInteger(reference)) page = (reference as number) + 1;
            else if (reference) page = (await this.pdf.getPageIndex(reference as never)) + 1;
          } catch {
            /* Unresolved sections are left out instead of guessing a page. */
          }
        }
      }
      if (page) resolved.push({ title: section.title, page });
    }
    return resolved;
  }

  // ---- Find in document ---------------------------------------------------------

  private async buildTextIndex() {
    if (!this.pdf) return;
    this.textIndex = [];
    for (let index = 0; index < this.pdf.numPages; index++) {
      if (this.destroyed) return;
      try {
        const page = await this.pdf.getPage(index + 1);
        if (this.destroyed) return;
        const size = page.getViewport({ scale: 1 });
        this.correctPageSize(index, size.width, size.height);
        const content = await page.getTextContent();
        const strings = content.items.flatMap((item) => ("str" in item && typeof item.str === "string" ? [item.str] : []));
        let length = 0;
        const offsets = strings.map((text) => {
          const start = length;
          length += text.length;
          return start;
        });
        this.textIndex[index] = { strings, offsets, text: strings.join("") };
      } catch {
        /* One unreadable page must not disable the reader. */
      }
    }
    if (this.query) this.search(this.query, this.matchCase);
  }

  search(value: string, matchCase: boolean) {
    this.query = value.trim();
    this.matchCase = matchCase;
    this.hitList = [];
    if (this.query) {
      const needle = matchCase ? this.query : this.query.toLowerCase();
      for (let index = 0; index < this.textIndex.length && this.hitList.length < MAX_HITS; index++) {
        const page = this.textIndex[index];
        if (!page) continue;
        const haystack = matchCase ? page.text : page.text.toLowerCase();
        let from = 0;
        let position: number;
        while ((position = haystack.indexOf(needle, from)) !== -1 && this.hitList.length < MAX_HITS) {
          const end = position + needle.length;
          const items: number[] = [];
          page.offsets.forEach((offset, item) => {
            if (offset < end && offset + page.strings[item].length > position) items.push(item);
          });
          this.hitList.push({ pageIndex: index, items });
          from = end;
        }
      }
    }
    const currentHit = this.hitList.length ? 0 : -1;
    this.update({ hits: this.hitList.length, currentHit });
    this.applyHighlights();
    if (currentHit >= 0) void this.showHit(0);
  }

  async showHit(index: number) {
    if (!this.hitList.length) return;
    const currentHit = (index + this.hitList.length) % this.hitList.length;
    this.update({ currentHit });
    const hit = this.hitList[currentHit];
    this.goToPage(hit.pageIndex + 1, false);
    await this.renderPage(hit.pageIndex);
    this.applyHighlights();
    this.pages[hit.pageIndex].textDivs[hit.items[0]]?.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
  }

  private applyPageHighlights(index: number) {
    const page = this.pages[index];
    if (!page?.rendered) return;
    for (const span of page.textDivs) span.classList.remove("find-hit", "find-hit-current");
    for (const hit of this.hitList) {
      if (hit.pageIndex === index) for (const item of hit.items) page.textDivs[item]?.classList.add("find-hit");
    }
    const current = this.hitList[this.state.currentHit];
    if (current?.pageIndex === index) for (const item of current.items) page.textDivs[item]?.classList.add("find-hit-current");
  }

  private applyHighlights() {
    this.pages.forEach((_page, index) => this.applyPageHighlights(index));
  }

  // ---- Clean-up -----------------------------------------------------------------

  destroy() {
    this.destroyed = true;
    this.viewport.removeEventListener("scroll", this.onScroll);
    if (this.scrollFrame) cancelAnimationFrame(this.scrollFrame);
    this.pages.forEach((_page, index) => this.clearPage(index));
    void this.loadingTask?.destroy();
  }
}
