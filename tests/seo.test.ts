import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/*
 * Tests de SEO sobre hstquest.com: robots.txt y sitemap.xml
 * apuntando al dominio propio, página pública estática del
 * método HST enlazada desde la landing, verificación de Google
 * Search Console puesta y hueco de Bing preparado.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("SEO en hstquest.com", () => {
  test("robots.txt permite lo público, cierra la app y anuncia el sitemap", () => {
    const robots = read("public/robots.txt");
    expect(robots).toContain("User-agent: *");
    expect(robots).toContain("Allow: /");
    expect(robots).toContain("Disallow: /api/");
    expect(robots).toContain("Disallow: /login");
    expect(robots).toContain("Sitemap: https://hstquest.com/sitemap.xml");
    expect(robots).not.toContain("vercel.app");
  });

  test("sitemap.xml lista la landing y la página del método en el dominio", () => {
    const sitemap = read("public/sitemap.xml");
    expect(sitemap).toContain("<loc>https://hstquest.com/</loc>");
    expect(sitemap).toContain("<loc>https://hstquest.com/metodo-hst</loc>");
    expect(sitemap).not.toContain("vercel.app");
  });

  test("página del método: estática, con canonical y metadatos propios", () => {
    const page = read("public/metodo-hst.html");
    expect(page).toContain("<title>Método HST:");
    expect(page).toContain('rel="canonical" href="https://hstquest.com/metodo-hst"');
    expect(page).toContain('property="og:url" content="https://hstquest.com/metodo-hst"');
    expect(page).toContain('name="description"');
    expect(page).toContain("Hypertrophy-Specific Training");
    expect(page).toContain("15RM");
    expect(page).toContain("desacondicionamiento");
    expect(page).toContain('href="/"');
    expect(page).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  test("la landing enlaza la página del método y Vercel la sirve sin SPA", () => {
    const landing = read("src/pages/Landing.tsx");
    expect(landing).toContain('href="/metodo-hst"');
    const vercel = JSON.parse(read("vercel.json")) as {
      rewrites: { source: string; destination: string }[];
    };
    expect(vercel.rewrites[0]).toEqual({
      source: "/metodo-hst",
      destination: "/metodo-hst.html",
    });
    expect(vercel.rewrites[1].source).toContain("robots");
    expect(vercel.rewrites[1].source).toContain("sitemap");
  });

  test("verificación de Google puesta y hueco de Bing listo para pegar", () => {
    const html = read("index.html");
    // La etiqueta de Google va activa, fuera de cualquier comentario.
    const sinComentarios = html.replace(/<!--[\s\S]*?-->/g, "");
    expect(sinComentarios).toContain(
      '<meta name="google-site-verification" content="w2OI6ViK-J7WN__YLLjyr7RvRIaICQ2cFjAwOfsJk1Y">',
    );
    expect(html).not.toContain("PEGA_AQUI_EL_CODIGO_DE_GOOGLE");
    expect(html).toContain("msvalidate.01");
    expect(html).toContain("PEGA_AQUI_EL_CODIGO_DE_BING");
    expect(html).toContain('rel="canonical" href="https://hstquest.com/"');
    expect(html).not.toContain("hst-quest.vercel.app");
  });
});
