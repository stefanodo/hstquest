import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text"],
      include: ["src/lib/hst.ts", "server/**/*.ts"],
      exclude: ["server/index.ts"],
      thresholds: { lines: 80, functions: 80 },
    },
  },
});
