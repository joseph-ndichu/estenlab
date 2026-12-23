// Unit tests need no database. The API tests (test/api.test.ts) also run when
// TEST_DATABASE_URL points at a set-up, seeded database.

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    env: {
      NODE_ENV: "test",
      LOG_LEVEL: "error",
      DATABASE_URL: process.env.TEST_DATABASE_URL || "postgres://unused:unused@127.0.0.1:1/unused",
      // Mounts the admin API; its tests stop before any database query.
      ADMIN_DATABASE_URL: process.env.TEST_ADMIN_DATABASE_URL || "postgres://unused:unused@127.0.0.1:1/unused",
      NEWS_SCHEDULER: "off",
      SERVE_CLIENT: "off",
      SITE_URL: "https://site.invalid/",
      NEWS_IMAGE_DIR: "data/test-news-images",
    },
  },
});
