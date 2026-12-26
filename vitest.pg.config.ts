import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Database-backed tests share the CI runner with other jobs; the 5 s default
    // timed out on main without anything being wrong.
    testTimeout: 20_000,
    include: [
      "tests/integration/**/*.test.ts",
      "tests/integration/**/*.test.mjs",
    ],
  },
  resolve: {
    alias: {
      "@": new URL(".", import.meta.url).pathname,
      "server-only": new URL("./tests/unit/mocks/server-only.ts", import.meta.url).pathname,
    },
  },
});
