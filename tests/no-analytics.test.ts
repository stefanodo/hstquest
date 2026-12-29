/*
 * Regresión (29 dic 2026): Stefano retiró Vercel Web Analytics
 * porque en Pro se cobra por evento. Este test impide que el
 * paquete, el wrapper o los eventos vuelvan sin decisión expresa.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("sin Vercel Analytics", () => {
  test("paquete, wrapper y eventos fuera del repo", () => {
    expect(existsSync(join(root, "src/lib/analytics.ts"))).toBe(false);
    expect(existsSync(join(root, "tests/analytics.test.tsx"))).toBe(false);
    for (const p of [
      "package.json",
      "src/main.tsx",
      "src/pages/Landing.tsx",
      "src/pages/Login.tsx",
      "src/components/LanguageSelector.tsx",
    ]) {
      const src = read(p);
      expect(src, p).not.toContain("@vercel/analytics");
      expect(src, p).not.toContain("_vercel/insights");
      expect(src, p).not.toContain("trackEvent");
      expect(src, p).not.toContain("enter_train_click");
      expect(src, p).not.toContain("login_completed");
    }
  });
});
