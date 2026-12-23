// ---------------------------------------------------------------------------
// components/Icons.tsx - v1's small SVG icons, drawn exactly as v1 did.
// All are decorative (aria-hidden); the button or link carries the label.
// ---------------------------------------------------------------------------

// The EstenLab mark: a thin square with three strokes, the last one short.
export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg height={size} width={size} viewBox="0 0 30 30" role="img" aria-hidden="true">
      <rect fill="none" height="27" stroke="currentColor" strokeWidth="1.6" width="27" x="1.5" y="1.5" />
      <line stroke="currentColor" strokeWidth="2.1" x1="7" x2="23" y1="9.5" y2="9.5" />
      <line stroke="currentColor" strokeWidth="2.1" x1="7" x2="23" y1="15" y2="15" />
      <line stroke="currentColor" strokeWidth="2.1" x1="7" x2="14" y1="20.5" y2="20.5" />
    </svg>
  );
}

// The magnifier in v1's search boxes.
export function SearchIcon() {
  return (
    <span aria-hidden="true" className="search__icon">
      <svg height="16" viewBox="0 0 24 24" width="16">
        <circle cx="11" cy="11" fill="none" r="7" stroke="currentColor" strokeWidth="1.7" />
        <line stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" x1="16.2" x2="21" y1="16.2" y2="21" />
      </svg>
    </span>
  );
}

const stroke = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

// The PDF reader's toolbar icons.
export const ReaderIcon = {
  previous: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M14.5 5.5L8 12l6.5 6.5" {...stroke} strokeWidth="1.8" />
    </svg>
  ),
  next: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M9.5 5.5L16 12l-6.5 6.5" {...stroke} strokeWidth="1.8" />
    </svg>
  ),
  zoomOut: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M5 12h14" {...stroke} strokeWidth="1.7" />
    </svg>
  ),
  zoomIn: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M12 5v14M5 12h14" {...stroke} strokeWidth="1.7" />
    </svg>
  ),
  search: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <circle cx="11" cy="11" fill="none" r="7" stroke="currentColor" strokeWidth="1.7" />
      <line stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" x1="16.2" x2="21" y1="16.2" y2="21" />
    </svg>
  ),
  expand: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" {...stroke} strokeWidth="1.7" />
    </svg>
  ),
  compress: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5" {...stroke} strokeWidth="1.7" />
    </svg>
  ),
  open: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M14 5h5v5M19 5l-8.5 8.5" {...stroke} strokeWidth="1.7" />
      <path d="M19 14v4a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" {...stroke} strokeWidth="1.7" />
    </svg>
  ),
  up: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="rotate-180">
      <path d="M7 10l5 5 5-5" {...stroke} strokeWidth="1.7" />
    </svg>
  ),
  down: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M7 10l5 5 5-5" {...stroke} strokeWidth="1.7" />
    </svg>
  ),
  close: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M6 6l12 12M18 6L6 18" {...stroke} strokeWidth="1.7" />
    </svg>
  ),
};

// The Contact page's buttons: email, WhatsApp, GitHub and Fiverr.
export const ContactIcon = {
  email: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <rect height="14" rx="1.5" width="18" x="3" y="5" {...stroke} strokeWidth="1.7" />
      <path d="M3.5 6l8.5 7 8.5-7" {...stroke} strokeWidth="1.7" />
    </svg>
  ),
  whatsapp: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path d="M3.6 20.4l1.3-4.3A8.6 8.6 0 1 1 8 19.2z" {...stroke} strokeWidth="1.6" />
      <path
        d="M9.1 7.6c-.4 0-.9.5-.9 1.3 0 1.9 2.8 5.6 5.9 6.6.9.3 1.8-.1 2.1-.8.1-.4.1-.7-.2-.9l-1.6-.8c-.3-.1-.5 0-.7.2l-.5.6c-1.1-.4-2.4-1.6-2.9-2.7l.5-.6c.2-.2.2-.4.1-.7l-.7-1.7c-.1-.3-.4-.5-.7-.5z"
        fill="currentColor"
      />
    </svg>
  ),
  github: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <path
        d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3"
        fill="currentColor"
      />
    </svg>
  ),
  // Fiverr: its "fi" mark.
  fiverr: () => (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
      <text fill="currentColor" fontFamily="Arial, Helvetica, sans-serif" fontSize="18" fontWeight="900" textAnchor="middle" x="10.5" y="18">
        fi
      </text>
      <circle cx="19.2" cy="16.6" fill="currentColor" r="2" />
    </svg>
  ),
};
