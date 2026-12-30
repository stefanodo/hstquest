import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/*
 * Una sola 404 en todo el sitio: la estática public/404.html,
 * servida con estado 404 real y noindex, diseño simple sin
 * gráfico entre los dos cuatros. La ruta comodín de la SPA
 * redirige a ella; no existe una segunda página 404.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("404 única", () => {
  test("no existe página 404 de la SPA", () => {
    expect(existsSync(join(root, "src/pages/NotFound.tsx"))).toBe(false);
    const routes = read("src/routes/routes.tsx");
    expect(routes).toContain("StaticNotFound");
    expect(routes).toContain('window.location.replace("/404")');
    expect(read("src/styles.css")).not.toContain(".notfound-");
  });

  test("la estática es simple, noindex y con enlaces ámbar", () => {
    const page = read("public/404.html");
    expect(page).toContain('name="robots" content="noindex, follow"');
    expect(page).toContain("Error 404 · 15 · 10 · 5");
    expect(page).toContain("Esta sesión");
    expect(page).not.toContain('class="code"');
    expect(page).not.toContain('class="rings"');
    expect(page).toContain("a{text-decoration:none;color:var(--amber)}");
    expect(page).toContain('href="/metodo-hst"');
  });
});
