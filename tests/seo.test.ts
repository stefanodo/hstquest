import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/*
 * Tests de SEO sobre hstquest.com: robots.txt y sitemap.xml
 * apuntando al dominio propio, página pública estática del
 * método HST enlazada desde la landing y huecos preparados
 * para pegar la verificación de Google y Bing.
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
    expect(robots).toContain("Disallow: /rutina/");
    expect(robots).toContain("Sitemap: https://hstquest.com/sitemap.xml");
    expect(robots).not.toContain("vercel.app");
  });

  test("sitemap.xml lista la landing y la página del método en el dominio", () => {
    const sitemap = read("public/sitemap.xml");
    expect(sitemap).toContain("<loc>https://hstquest.com/</loc>");
    expect(sitemap).toContain("<loc>https://hstquest.com/en</loc>");
    expect(sitemap).toContain("<loc>https://hstquest.com/metodo-hst</loc>");
    expect(sitemap).toContain(
      '<xhtml:link rel="alternate" hreflang="en" href="https://hstquest.com/en"/>'
    );
    expect(sitemap).toContain(
      '<xhtml:link rel="alternate" hreflang="es" href="https://hstquest.com/"/>'
    );
    expect(sitemap).not.toContain("vercel.app");
    expect(sitemap).toContain("<lastmod>2027-01-01</lastmod>");
    expect(sitemap).not.toContain("2026-12-28");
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
    expect(landing).toContain('"/metodo-hst"');
    expect(landing).toContain('"/en/hst-method"');
    const vercel = JSON.parse(read("vercel.json")) as {
      rewrites: { source: string; destination: string }[];
    };
    expect(vercel.rewrites[0]).toEqual({
      source: "/metodo-hst",
      destination: "/metodo-hst.html",
    });
    expect(vercel.rewrites).toContainEqual({
      source: "/en",
      destination: "/en.html",
    });
    // Sin catch-all: solo rutas SPA conocidas; el resto es 404 real.
    const sources = vercel.rewrites.map((w) => w.source);
    expect(sources).not.toContain("/((?!api/).*)");
    for (const route of ["/login", "/mapa", "/mision", "/heroe", "/ajustes"]) {
      expect(sources).toContain(route);
    }
    // Vercel rechaza grupos regex en rewrites: nada de "(a|b)" en source.
    expect(sources.some((x) => x.includes("("))).toBe(false);
    expect(sources).toContain("/rutina/:code");
    expect(sources).toContain("/culturismo-clasico-hst");
    expect(sources).toContain("/en/classic-bodybuilding-hst");
  });

  test("landing en inglés en /en con canonical y hreflang cruzados", () => {
    const es = read("index.html");
    const en = read("en.html");
    for (const html of [es, en]) {
      expect(html).toContain(
        '<link rel="alternate" hreflang="es" href="https://hstquest.com/">'
      );
      expect(html).toContain(
        '<link rel="alternate" hreflang="en" href="https://hstquest.com/en">'
      );
      expect(html).toContain(
        '<link rel="alternate" hreflang="x-default" href="https://hstquest.com/">'
      );
      expect(html).not.toContain("vercel.app");
    }
    expect(en).toContain('<html lang="en">');
    expect(en).toContain("<title>HST Quest — HST without the notebook | Training app</title>");
    expect(en).toContain('rel="canonical" href="https://hstquest.com/en"');
    expect(en).toContain('property="og:url" content="https://hstquest.com/en"');
    expect(en).toContain('property="og:locale" content="en_US"');
    expect(en).toContain(
      'property="og:image" content="https://hstquest.com/og-en-2027.png"'
    );
    expect(es).toContain('property="og:locale" content="es_ES"');
    expect(es).toContain(
      'property="og:image" content="https://hstquest.com/og-2027.png"'
    );
  });

  test("verificación de Google puesta y sin placeholder de Bing", () => {
    const html = read("index.html");
    const sinComentarios = html.replace(/<!--[\s\S]*?-->/g, "");
    expect(sinComentarios).toContain(
      '<meta name="google-site-verification" content="w2OI6ViK-J7WN__YLLjyr7RvRIaICQ2cFjAwOfsJk1Y">',
    );
    expect(html).not.toContain("PEGA_AQUI_EL_CODIGO_DE_GOOGLE");
    // Bing se importó desde Search Console: no queda placeholder.
    expect(html).not.toContain("PEGA_AQUI_EL_CODIGO_DE_BING");
    expect(read("en.html")).not.toContain("PEGA_AQUI");
    expect(html).toContain('rel="canonical" href="https://hstquest.com/"');
    expect(html).not.toContain("hst-quest.vercel.app");
  });

  test("favicon SVG vectorial, PNG para Google y nombre del sitio, sin data: URI", () => {
    // Google Search solo muestra favicon si es un fichero rastreable
    // en formato raster admitido (PNG/ICO...), cuadrado y en URL
    // estable; el SVG en data: URI que había daba el globo genérico.
    for (const page of [
      "index.html",
      "en.html",
      "public/metodo-hst.html",
      "public/en/hst-method.html",
    ]) {
      const html = read(page);
      expect(html).toContain(
        '<link rel="icon" type="image/svg+xml" href="/logo.svg">'
      );
      expect(html).toContain(
        '<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">'
      );
      expect(html).toContain(
        '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">'
      );
      expect(html).not.toContain('rel="icon" href="data:');
    }
    // Los PNG se generan en el build (scripts/generate-favicon.mjs) y
    // ningún rewrite de la SPA debe capturarlos: solo rutas conocidas.
    const pkg = JSON.parse(read("package.json")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts.build).toContain("scripts/generate-favicon.mjs");
    expect(read("scripts/generate-favicon.mjs")).toContain(
      "public/favicon-192.png"
    );
    const vercel = JSON.parse(read("vercel.json")) as {
      rewrites: { source: string }[];
    };
    for (const w of vercel.rewrites) {
      expect(w.source).not.toContain("favicon");
      expect(w.source).not.toContain(".*");
    }
    expect(read("public/robots.txt")).not.toContain("favicon");

    // Nombre del sitio en resultados: Google lo toma del WebSite
    // structured data de la home (y og:site_name); sin WebSite
    // enseñaba el dominio hstquest.com en vez de «HST Quest».
    for (const page of ["index.html", "en.html"]) {
      const html = read(page);
      expect(html).toContain('"@type":"WebSite"');
      expect(html).toContain('"name":"HST Quest"');
      expect(html).toContain(
        '<meta property="og:site_name" content="HST Quest">'
      );
    }
  });

  test("descripciones cortas con Boost y schema sin precios Plus", () => {
    for (const page of ["index.html", "en.html", "public/metodo-hst.html", "public/en/hst-method.html"]) {
      const html = read(page);
      const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
      expect(desc.length).toBeGreaterThan(80);
      expect(desc.length).toBeLessThanOrEqual(160);
      expect(desc).toContain("Boost");
      expect(html).not.toContain("Plus mensual");
      expect(html).not.toContain("Plus monthly");
    }
    expect(read("index.html")).toContain("Boost +10 % y +20 %");
    expect(read("en.html")).toContain("Boost +10% and +20%");
    expect(read("public/metodo-hst.html")).toContain("Boost Performance");
    expect(read("public/en/hst-method.html")).toContain("Boost Performance");
  });

  test("app, login y rutinas compartidas con X-Robots-Tag noindex", () => {
    const vercel = JSON.parse(read("vercel.json")) as {
      headers: { source: string; headers: { key: string; value: string }[] }[];
    };
    const rule = vercel.headers.find((h) => h.source.includes("rutina"));
    expect(rule?.source).toContain("login");
    expect(rule?.headers).toContainEqual({
      key: "X-Robots-Tag",
      value: "noindex, nofollow",
    });
  });

  test("intención entrenamiento/fitness/musculación sin stuffing", () => {
    expect(read("index.html")).toContain("App de entrenamiento");
    expect(read("index.html")).toContain("musculación e hipertrofia");
    expect(read("en.html")).toContain("Training app");
    expect(read("public/metodo-hst.html")).toContain(
      "entrenamiento de musculación e hipertrofia"
    );
    expect(read("public/metodo-hst.html")).toContain(
      "¿El HST sirve para ganar masa muscular?"
    );
    expect(read("public/metodo-hst.html")).toContain(
      "¿Es una rutina full body de 3 días?"
    );
    expect(read("public/en/hst-method.html")).toContain(
      "Muscle-Building and Hypertrophy Training"
    );
    expect(read("public/en/hst-method.html")).toContain(
      "Does HST build muscle mass?"
    );
  });

  test("404 real: 404.html estática noindex y sin rewrite comodín", () => {
    const page = read("public/404.html");
    expect(page).toContain("404");
    expect(page).toContain('name="robots" content="noindex, follow"');
    expect(page).toContain('href="/"');
    expect(page).toContain('href="/metodo-hst"');
    // Diseno simple aprobado: sin 4-circulo-4 grande.
    expect(page).not.toContain('class="code"');
    expect(page).not.toContain('class="rings"');
    expect(page).toContain("Error 404 · 15 · 10 · 5");
    expect(page).toContain("Esta sesión");
    const vercel = JSON.parse(read("vercel.json")) as {
      rewrites: { source: string; destination: string }[];
    };
    // Ningún rewrite captura rutas desconocidas hacia la SPA.
    for (const w of vercel.rewrites) {
      expect(w.source).not.toContain(".*");
    }
  });

  test("landing prerenderizada: contenido indexable en el HTML inicial", () => {
    const es = read("index.html");
    const en = read("en.html");
    expect(es).toContain("<h1>HST sin<br>la <em>libreta</em>.</h1>");
    expect(es).toContain("Musculación e hipertrofia");
    expect(es).toContain("Boost +10 %");
    expect(es).toContain('href="/metodo-hst"');
    expect(en).toContain("<h1>HST without<br>the <em>notebook</em>.</h1>");
    expect(en).toContain("Boost +10%");
    expect(en).toContain('href="/en/hst-method"');
    // CSS critico inline: nada de pagina fantasma sin estilos
    // al volver del metodo a inicio antes de que React monte.
    for (const html of [es, en]) {
      expect(html).toContain("CSS critico del prerender");
      expect(html).toContain("prefers-color-scheme:light");
      // Acotado a .prerender: nunca debe pintar los botones de
      // la landing montada (texto ambar sobre degradado ambar).
      expect(html).toContain(".prerender .btn{");
      expect(html).toContain("color:#231300");
      expect(html).not.toContain(".landing a{color:var(--amber-text)");
      // Replica exacta del primer viewport React: sin salto CLS
      // al montar (ambient, #app, selector, hero y telefono).
      expect(html).toContain('class="ambient"');
      expect(html).toContain('id="app"');
      expect(html).toContain("language-selector");
      expect(html).toContain("landing-phone");
      expect(html).toContain('class="landing-seo"');
      expect(html).toContain('src="/theme-init.js"');
    }
    // El parrafo SEO vive igual en React: no desaparece al montar.
    expect(read("src/pages/Landing.tsx")).toContain('className="landing-seo"');
    expect(read("src/styles.css")).not.toContain("animation:landing-rise");
    // 404 por idioma: una sola estatica, /en/* en ingles.
    const nf = read("public/404.html");
    expect(nf).toContain('src="/404-lang.js"');
    expect(nf).toContain("This session");
    expect(nf).toContain("Esta sesión");
    expect(nf).toContain('content="noindex, follow"');
    expect(read("public/404-lang.js")).toContain("location.pathname");
    // La landing principal sigue limpia de temas editoriales.
    for (const html of [es, en]) {
      expect(html).not.toMatch(/Arnold|Olympia|testosterona|péptidos|peptides/i);
    }
  });

  test("editorial culturismo clásico ES/EN enlazada desde el método y en sitemap", () => {
    const es = read("public/culturismo-clasico-hst.html");
    const en = read("public/en/classic-bodybuilding-hst.html");
    expect(es).toContain("Arnold");
    expect(es).toContain("Mr. Olympia");
    expect(es).toContain("Arnold Classic");
    expect(es).toContain("no está afiliada");
    expect(es).toContain('rel="canonical" href="https://hstquest.com/culturismo-clasico-hst"');
    expect(en).toContain("not affiliated");
    expect(en).toContain('rel="canonical" href="https://hstquest.com/en/classic-bodybuilding-hst"');
    expect(read("public/metodo-hst.html")).toContain('class="editorial" href="/culturismo-clasico-hst"');
    expect(read("public/metodo-hst.html")).toContain("Lectura editorial");
    expect(read("public/en/hst-method.html")).toContain('class="editorial" href="/en/classic-bodybuilding-hst"');
    const sitemap = read("public/sitemap.xml");
    expect(sitemap).toContain("<loc>https://hstquest.com/culturismo-clasico-hst</loc>");
    expect(sitemap).toContain("<loc>https://hstquest.com/en/classic-bodybuilding-hst</loc>");
    expect(sitemap).not.toContain("404");
    // Sin subrayado en enlaces: affordance por color/peso/hover/foco.
    for (const page of [
      "public/metodo-hst.html",
      "public/en/hst-method.html",
      "public/culturismo-clasico-hst.html",
      "public/en/classic-bodybuilding-hst.html",
      "public/404.html",
      "src/styles.css",
    ]) {
      expect(read(page)).toMatch(/a\{text-decoration:none[;}]/);
      expect(read(page)).toContain("a:focus-visible");
    }
  });
});
