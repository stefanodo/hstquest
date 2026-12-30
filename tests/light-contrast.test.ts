import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(join(root, "src/styles.css"), "utf8");
const glass = readFileSync(join(root, "ios/HSTQuest/Views/Glass.swift"), "utf8");

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("contraste light: texto acento legible, dark intacto", () => {
  test("--amber-text en light alcanza AA sobre fondos claros reales", () => {
    const light = css.match(/html\[data-theme="light"\]\{\s*--amber-text:(#[0-9a-f]{6})/i);
    expect(light).not.toBeNull();
    const fg = light![1];
    for (const bg of ["#f2f0ea", "#e9e6dd", "#f7e3c8", "#ffffff"]) {
      expect(contrast(fg, bg), `${fg} sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("eyebrow y etiquetas usan el token de texto, no el ámbar de relleno", () => {
    expect(css).toMatch(/\.eyebrow\{[^}]*color:var\(--amber-text\)/);
    expect(css).toMatch(/\.block-head \.tag\{[^}]*color:var\(--amber-text\)/);
    expect(css).toMatch(/\.node \.pct\{[^}]*color:var\(--amber-text\)/);
    // Dark sin cambios: el token en oscuro sigue siendo el ámbar de marca.
    expect(css).toContain("--amber-text:#ffb020");
  });

  test("iOS hstAccent en claro es el mismo tono oscuro AA", () => {
    expect(glass).toContain("UIColor(red: 0.54, green: 0.24, blue: 0.0, alpha: 1)");
    expect(contrast("#8a3d00", "#f2f0ea")).toBeGreaterThanOrEqual(4.5);
  });
});
