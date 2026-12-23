// ---------------------------------------------------------------------------
// components/Pager.tsx - numbered pages: ‹ Previous 1 … 4 5 6 … 12 Next ›
// Shown only when there is more than one page.
// ---------------------------------------------------------------------------

// The page numbers to show, with "gap" where pages are skipped.
function pageList(current: number, last: number): Array<number | "gap"> {
  const pages = [...new Set([1, last, current - 1, current, current + 1])]
    .filter((page) => page >= 1 && page <= last)
    .sort((a, b) => a - b);
  const result: Array<number | "gap"> = [];
  pages.forEach((page, index) => {
    if (index && page - pages[index - 1] > 1) result.push("gap");
    result.push(page);
  });
  return result;
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="pager">
      <button disabled={page <= 1} type="button" onClick={() => onPage(page - 1)}>
        ‹ Previous
      </button>
      {pageList(page, pages).map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} className="pager__gap">
            …
          </span>
        ) : (
          <button key={item} aria-current={item === page ? "page" : undefined} type="button" onClick={() => onPage(item)}>
            {item}
          </button>
        ),
      )}
      <button disabled={page >= pages} type="button" onClick={() => onPage(page + 1)}>
        Next ›
      </button>
    </nav>
  );
}
