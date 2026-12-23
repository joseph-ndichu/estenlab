// Runs in <head> before the stylesheets apply, so a saved dark theme never
// flashes light first (v1's js/theme.js). The theme button itself lives in
// src/components/ThemeToggle.tsx and uses the same storage key.
// The preference is a functional setting kept in this browser only.
(function () {
  "use strict";
  var theme = null;
  try {
    var saved = localStorage.getItem("tessencompany.theme.v1");
    if (saved === "light" || saved === "dark") theme = saved;
  } catch (error) {
    // Storage blocked (private mode): follow the system setting.
  }
  if (!theme) theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#11161c" : "#f5f4f0");
})();
