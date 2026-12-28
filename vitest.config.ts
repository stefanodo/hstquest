import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
  version: string;
};

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text"],
      include: [
        "src/lib/hst.ts",
        "src/lib/avatar-crop.ts",
        "src/lib/progress-photos.ts",
        "src/stores/**/*.ts",
        "src/hooks/**/*.ts",
        "server/**/*.ts",
      ],
      exclude: ["server/index.ts"],
      thresholds: { lines: 80, functions: 80 },
    },
  },
});
