import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const readme = read("README.es.md");
const contributing = read("CONTRIBUTING.md");
const changelog = read("CHANGELOG.md");

const PREVIEW_ORIGIN =
  "https://hst-quest-git-develop-stefano-dos-projects.vercel.app";

describe("orígenes de Google autorizados para producción y Preview", () => {
  test("README lista producción, alias de develop y localhost como orígenes", () => {
    expect(readme).toContain("orígenes autorizados de JavaScript");
    expect(readme).toContain("`https://hstquest.com` (producción)");
    expect(readme).toContain("`https://hst-quest.vercel.app`");
    expect(readme).toContain(PREVIEW_ORIGIN);
    expect(readme).toContain("`http://localhost:5173`");
    expect(readme).toContain("`http://localhost:3001`");
  });

  test("README y CONTRIBUTING explican el origin_mismatch y no autorizar URL por despliegue", () => {
    expect(readme).toContain("Error 400: origin_mismatch");
    expect(readme).toContain("no se autorizan");
    expect(contributing).toContain(PREVIEW_ORIGIN);
    expect(contributing).toContain("origin_mismatch");
  });

  test("CHANGELOG registra en la release la corrección documental", () => {
    const unreleased = changelog.split("## [1.0.0]")[0];
    expect(unreleased).toContain("origin_mismatch");
    expect(unreleased).toContain(PREVIEW_ORIGIN);
  });
});
