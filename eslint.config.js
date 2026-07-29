import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "coverage/**",
      "dist/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["app.js", "src/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        google: "readonly",
      },
    },
  },
  {
    files: ["*.config.js", "scripts/**/*.mjs", "tests/**/*.js", "e2e/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ["src/point-status.worker.js"],
    languageOptions: {
      globals: {
        ...globals.worker,
      },
    },
  },
];
