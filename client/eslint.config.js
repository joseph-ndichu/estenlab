// ---------------------------------------------------------------------------
// eslint.config.js - the website's code checks (npm run lint).
//
// The standard recommended rules for JavaScript and TypeScript, React's
// rules of hooks, and eslint-plugin-security. Its detect-object-injection
// rule is off: it flags nearly every obj[key] and is widely disabled for its
// false positives.
// ---------------------------------------------------------------------------

import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import security from "eslint-plugin-security";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "node_modules/", "public/"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  security.configs.recommended,
  {
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "security/detect-object-injection": "off",
      // `_name` marks a value that is deliberately unused.
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // Build helpers run in Node, not the browser.
    files: ["scripts/**"],
    languageOptions: { globals: { process: "readonly", console: "readonly" } },
  },
);
