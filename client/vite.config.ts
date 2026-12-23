// ---------------------------------------------------------------------------
// vite.config.ts - how Vite serves the site in development and builds it.
//
// Development: the browser talks only to Vite (http://localhost:5173).
// Requests for /api, robots.txt, sitemap.xml and old v1 addresses are
// forwarded to the API on port 8080, so the code uses the same addresses as
// in production and no cross-origin requests are needed.
// ---------------------------------------------------------------------------

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const api = { target: "http://127.0.0.1:8080", changeOrigin: false };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1", // this computer only
    port: 5173,
    strictPort: true, // the API's allowed-origin list names 5173 exactly
    fs: { allow: [".."] }, // ../shared holds code shared with the server
    proxy: {
      "/api": api,
      "/robots.txt": api,
      // Report PDFs (the ones uploaded on /admin, and any added in public/).
      "/documents": api,
      // Article pictures (uploaded on /admin).
      "/article-images": api,
      "/sitemap.xml": api,
      // Old addresses (redirected by the server): *.html, research-x,
      // report-x and about
      "^/(?:[a-z0-9-]+\\.html|research-[a-z0-9-]+|report-[a-z0-9-]+|about)(?:\\?.*)?$": api,
    },
  },
  build: {
    target: "es2022",
    assetsDir: "static", // hashed build files; /assets holds v1's photos
    sourcemap: false, // do not publish the source code
    chunkSizeWarningLimit: 700, // pdf.js is large; it loads only on report pages
  },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
});
