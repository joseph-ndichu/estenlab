// ---------------------------------------------------------------------------
// eslint.config.js - the server's code checks (npm run lint).
//
// The standard recommended rules for JavaScript and TypeScript, plus
// eslint-plugin-security (Node.js Best Practices: "use security linter
// rules"). Two of its rules are off (see below), each with its reason.
// ---------------------------------------------------------------------------

import js from "@eslint/js";
import security from "eslint-plugin-security";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "node_modules/", "data/"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  security.configs.recommended,
  {
    rules: {
      "security/detect-object-injection": "off",
      // Every file path in this server is a configured folder plus a name
      // checked against a strict pattern first (picture fingerprints, slugs,
      // upload ids, migration names); reviewed by hand. The rule cannot see
      // those checks, so it would flag every one of them.
      "security/detect-non-literal-fs-filename": "off",
      // `_name` marks a value that is deliberately unused.
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // Tests read API answers loosely on purpose; the assertions check them.
    files: ["test/**"],
    rules: { "@typescript-eslint/no-explicit-any": "off" },
  },
);
