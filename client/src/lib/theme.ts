// ---------------------------------------------------------------------------
// lib/theme.ts - light and dark mode, as on v1.
//
// public/theme.js applies the right theme before the first paint. These
// helpers keep it in step once React runs. The choice is stored only in
// this browser (a functional setting, not tracking).
// ---------------------------------------------------------------------------

export type Theme = "light" | "dark";

const KEY = "tessencompany.theme.v1"; // same key as v1, so old visitors keep their choice

export function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null; // storage blocked: follow the system
  }
}

export function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  // The phone's browser bar matches the page.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#11161c" : "#f5f4f0");
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* The button still works for this page if storage is blocked. */
  }
  applyTheme(theme);
}

export const THEME_KEY = KEY;
