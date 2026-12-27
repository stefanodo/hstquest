import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lines = readFileSync(join(root, ".gitignore"), "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line.length > 0 && !line.startsWith("#"));

describe(".gitignore protege los secretos de entorno", () => {
  test("ignora cualquier variante de .env con el patrón .env*", () => {
    expect(lines).toContain(".env*");
    // Sin líneas sueltas que dejen fuera variantes como .env.production.
    expect(lines).not.toContain(".env");
    expect(lines).not.toContain(".env.local");
  });

  test("exceptúa .env.example después del patrón, para que siga versionado", () => {
    const patternIndex = lines.indexOf(".env*");
    const exceptionIndex = lines.indexOf("!.env.example");
    expect(exceptionIndex).toBeGreaterThan(patternIndex);
  });

  test(".env.example sigue presente en el proyecto", () => {
    expect(existsSync(join(root, ".env.example"))).toBe(true);
  });
});
