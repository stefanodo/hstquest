import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { APP_VERSION } from "../src/lib/version";
import { openApiDocument } from "../server/openapi";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string };
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("versión del release (SemVer, única fuente de verdad)", () => {
  test("package.json lleva una versión SemVer válida", () => {
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test("APP_VERSION inyectada en build es la de package.json", () => {
    expect(APP_VERSION).toBe(pkg.version);
  });

  test("Ajustes muestra la versión desde APP_VERSION, sin número escrito a mano", () => {
    const ajustes = read("src/pages/AjustesPage.tsx");
    expect(ajustes).toContain("HST Quest v{APP_VERSION}");
    expect(ajustes).not.toMatch(/HST Quest v\d+\.\d+\.\d+/);
  });

  test("la versión de la API OpenAPI coincide con la del release", () => {
    const doc = openApiDocument() as { info: { version: string } };
    expect(doc.info.version).toBe(pkg.version);
  });

  test("CHANGELOG documenta esta versión con su fecha", () => {
    const changelog = read("CHANGELOG.md");
    expect(changelog).toContain(`## [${pkg.version}] - 2026-12-28`);
  });

  test("CHANGELOG mantiene [Unreleased] sobre la versión publicada", () => {
    // Tras un release queda vacío; al reanudar develop acumula lo nuevo.
    const changelog = read("CHANGELOG.md");
    const unreleased = changelog.split(`## [${pkg.version}]`)[0];
    expect(unreleased).toContain("## [Unreleased]");
  });

  test("README anuncia la misma versión", () => {
    expect(read("README.es.md")).toContain(`v${pkg.version}`);
  });

  test("README declara el repositorio público de portfolio, sin licencia de uso", () => {
    const readme = read("README.es.md");
    expect(readme).toContain("Repositorio público de escaparate profesional");
    expect(readme).toContain("Todos los derechos reservados");
    expect(readme).toContain("sin licencia de uso");
    expect(readme).not.toContain("Repositorio privado de escaparate");
  });
});
