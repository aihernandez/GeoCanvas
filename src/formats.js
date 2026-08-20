// Thin barrel re-exporting the format strategies in ./formats/. Kept so
// existing imports (app.js, configuration.js, tests) don't need to change
// paths; new code can import from "./formats/index.js" directly.
export * from "./formats/index.js";
