import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const readme = read("README.md");
const contributing = read("CONTRIBUTING.md");
const changelog = read("CHANGELOG.md");

describe("flujo de ramas documentado (develop / feature / release / hotfix)", () => {
  test("README documenta develop, feature, release y hotfix con su origen", () => {
    expect(readme).toContain("## Flujo de ramas y contribución");
    expect(readme).toContain("**`develop`**");
    expect(readme).toContain("**`feature/<nombre>`**");
    expect(readme).toContain("**`release/x.y.z`**");
    expect(readme).toContain("**`hotfix/x.y.z`**");
    expect(readme).toContain("CONTRIBUTING.md");
  });

  test("README deja claro que producción solo despliega desde main y el resto es Preview", () => {
    expect(readme).toContain("La rama de producción es");
    expect(readme).toContain("despliegue **Preview**");
    expect(readme).toContain("producción\nnunca despliega desde una rama que no sea `main`");
  });

  test("la rama release se crea al preparar la versión, no se mantiene vacía", () => {
    expect(readme).toContain("no se mantiene una rama de release vacía");
    expect(contributing).toContain("no se mantiene una rama de release vacía");
  });

  test("CONTRIBUTING detalla el cierre de release: fusión a main, tag y vuelta a develop", () => {
    expect(contributing).toContain("se fusiona `release/x.y.z` en `main`");
    expect(contributing).toContain("se etiqueta");
    expect(contributing).toContain("de vuelta en `develop`");
    expect(contributing).toContain("Versionado Semántico");
  });

  test("CHANGELOG [Unreleased] registra el cambio de proceso", () => {
    const unreleased = changelog.split("## [1.0.0]")[0];
    expect(unreleased).toContain("Flujo de ramas tipo GitFlow");
    expect(unreleased).toContain("`develop`");
    expect(unreleased).toContain("`release/x.y.z`");
  });
});
