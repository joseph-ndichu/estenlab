// ---------------------------------------------------------------------------
// components/SearchToggle.tsx - the small round search button used on a
// category's documents and on the News desks.
// ---------------------------------------------------------------------------

import { useEffect, useId, useRef, useState } from "react";
import { SearchIcon } from "./Icons";

// A search icon in the corner. Clicking it opens a small search box; it
// searches 250 ms after typing stops. Escape or × closes it and clears it.
export function SearchToggle({
  value,
  label,
  placeholder,
  onSearch,
}: {
  value: string;
  label: string;
  placeholder: string;
  onSearch: (text: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(Boolean(value));
  const [text, setText] = useState(value);
  const input = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  // The address changed without typing (Back/Forward): show its search.
  useEffect(() => {
    setText((current) => (current.trim() === value ? current : value));
    if (value) setOpen(true);
  }, [value]);

  // Search after a short pause in typing.
  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(() => onSearch(text.trim()), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  function close() {
    setText("");
    onSearch("");
    setOpen(false);
  }

  if (!open) {
    return (
      <button aria-label={label} className="search-toggle" title={label} type="button" onClick={() => setOpen(true)}>
        <SearchIcon />
      </button>
    );
  }
  return (
    <form
      className="search category-search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
    >
      <label className="visually-hidden" htmlFor={id}>
        {label}
      </label>
      <SearchIcon />
      <input
        ref={input}
        autoComplete="off"
        id={id}
        maxLength={100}
        placeholder={placeholder}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && close()}
      />
      <button aria-label="Close search" className="category-search__close" type="button" onClick={close}>
        ×
      </button>
    </form>
  );
}
