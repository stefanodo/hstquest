import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text"],
      include: [
        "src/lib/hst.ts",
        "src/lib/avatar-crop.ts",
        "src/stores/**/*.ts",
        "src/hooks/**/*.ts",
        "server/**/*.ts",
      ],
      exclude: ["server/index.ts"],
      thresholds: { lines: 80, functions: 80 },
    },
  },
});
