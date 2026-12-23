// ---------------------------------------------------------------------------
// components/ThemeToggle.tsx - v1's light/dark pill button.
// (The header renders two: one for desktop, one inside the phone menu.)
//
// Same markup and classes as v1 (moon in light mode, sun in dark mode, the
// label naming the mode you will switch to). It follows the system setting
// until the visitor chooses, and stays in step across open tabs.
// ---------------------------------------------------------------------------

import { useEffect, useState } from "react";
import { applyTheme, currentTheme, saveTheme, storedTheme, systemTheme, THEME_KEY, type Theme } from "../lib/theme";

export function ThemeToggle({ onToggle, className = "" }: { onToggle?: () => void; className?: string }) {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  useEffect(() => {
    // The system switched light/dark: follow it unless the visitor chose.
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const followSystem = () => {
      if (storedTheme()) return;
      applyTheme(systemTheme());
      setTheme(systemTheme());
    };
    // Another tab changed the choice: match it.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_KEY && event.key !== null) return;
      const next = storedTheme() ?? systemTheme();
      applyTheme(next);
      setTheme(next);
    };
    // Any change to the page's theme (e.g. the other toggle - the header has
    // one for desktop and one inside the phone menu): show the right label.
    const observer = new MutationObserver(() => setTheme(currentTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    media.addEventListener("change", followSystem);
    window.addEventListener("storage", onStorage);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", followSystem);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const target: Theme = theme === "dark" ? "light" : "dark";

  return (
    <button
      aria-label={`Switch to ${target} mode`}
      aria-pressed={theme === "dark"}
      className={`theme-toggle ${className}`.trim()}
      title={`Switch to ${target} mode`}
      type="button"
      onClick={() => {
        saveTheme(target);
        setTheme(target);
        onToggle?.();
      }}
    >
      <span aria-hidden="true" className="theme-toggle__icon">
        <svg className="theme-toggle__moon" viewBox="0 0 24 24" focusable="false">
          <path
            d="M20.2 15.4A8.6 8.6 0 0 1 8.6 3.8 8.8 8.8 0 1 0 20.2 15.4Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <svg className="theme-toggle__sun" viewBox="0 0 24 24" focusable="false">
          <circle cx="12" cy="12" r="3.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M12 2.5v2.1m0 14.8v2.1m9.5-9.5h-2.1M4.6 12H2.5m16.2-6.7-1.5 1.5M6.8 17.2l-1.5 1.5m13.4 0-1.5-1.5M6.8 6.8 5.3 5.3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="theme-toggle__label">{target === "dark" ? "Dark" : "Light"}</span>
    </button>
  );
}
