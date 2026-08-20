import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/geometry.js", "src/formats/**/*.js", "src/configuration.js"],
      thresholds: {
        lines: 75,
        functions: 80,
        statements: 70,
        branches: 55,
      },
    },
  },
});
