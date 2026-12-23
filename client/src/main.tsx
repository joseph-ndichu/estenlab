// ---------------------------------------------------------------------------
// main.tsx - where the browser starts. Start reading the client here.
//
// public/theme.js has already applied the light/dark theme (it runs in
// <head>, before this file). This mounts the app into <div id="root">.
//
// React.StrictMode is deliberately not used: in development it renders each
// page twice, which would make the news "new mix per visit" pick twice and
// record a visit that was never shown. Production behaves the same either way.
// ---------------------------------------------------------------------------

import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import "./index.css";
import { startSmoothWheel } from "./lib/smoothWheel";

// Mouse-wheel scrolling glides to a soft stop (touch and trackpads stay native).
startSmoothWheel();

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
