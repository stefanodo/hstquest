import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { ogCardSvg } from "../server/og-card";

/*
 * Logo HST Quest «gym clásico de Atenas» (2 ene 2027, en develop
 * para aprobación de Stefano): columnas griegas crema con estrías
 * mínimas y chevrones ámbar juntos, delgados, sobre el medio, en
 * lienzo 1024. SVG vectorial como fuente única para que no se
 * pixele; PNG solo donde la plataforma lo exige (favicon de Google,
 * apple-touch-icon, OG y correo), generado desde el SVG.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

const PAGES = [
  "index.html",
  "en.html",
  "public/metodo-hst.html",
  "public/en/hst-method.html",
  "public/culturismo-clasico-hst.html",
  "public/en/classic-bodybuilding-hst.html",
  "public/404.html",
];

describe("logo HST Quest en SVG", () => {
  test("maestro con geometría y colores exactos, sin fuentes ni externos", () => {
    const svg = read("public/logo.svg");
    expect(svg).toContain('viewBox="0 0 1024 1024"');
    for (const color of ["#fff4e0", "#ffd23e", "#ff8a00", "#0b0e1a"]) {
      expect(svg).toContain(color);
    }
    // Chevrones juntos hasta el centro del fuste (x=312 y x=712).
    expect(svg).toContain("312,512 512,312 712,512");
    expect(svg).toContain("312,576 512,376 712,576");
    // Columnas con capitel/basa y estrías mínimas.
    expect(svg).toContain('M216 192 h192 v36 H216 Z');
    expect(svg).toContain('x1="312" y1="300"');
    expect(svg).not.toContain("<text");
    expect(svg).not.toContain("href=");
    expect(svg).not.toContain("@import");
    expect(svg).not.toContain("linearGradient");
  });

  test("una sola fuente: web, iOS y marca coinciden", () => {
    expect(read("resources/icon.svg")).toBe(read("public/logo.svg"));
    const brand = read("brand/hst-quest-logo-oscuro.svg");
    for (const color of ["#fff4e0", "#ffd23e", "#ff8a00", "#0b0e1a"]) {
      expect(brand).toContain(color);
    }
    expect(brand).toContain("312,512 512,312 712,512");
  });

  test("brand/ guarda las cuatro variaciones y su README", () => {
    const blanco = read("brand/hst-quest-logo-blanco.svg");
    expect(blanco).toContain("#14182e");
    expect(blanco).toContain("#ffd23e");
    for (const mono of [
      "brand/hst-quest-logo-mono-negro.svg",
      "brand/hst-quest-logo-mono-blanco.svg",
    ]) {
      const svg = read(mono);
      // Separación por luminancia: chevrones en dos grises.
      expect(svg).toContain("#8a8a8a");
      expect(svg).not.toContain("#ffd23e");
    }
    const readme = read("brand/README.md");
    for (const text of ["columnas griegas", "x=312", "x=712", "#fff4e0", "#ffd23e", "#ff8a00", "#0b0e1a", "luminancia"]) {
      expect(readme).toContain(text);
    }
    // Los maestros de marca no se sirven en la web.
    expect(read(".vercelignore")).toContain("brand/");
  });

  test("todas las páginas declaran favicon SVG, PNG de Google y manifest", () => {
    for (const page of PAGES) {
      const html = read(page);
      expect(html).toContain('<link rel="icon" type="image/svg+xml" href="/logo.svg">');
      expect(html).toContain(
        '<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">'
      );
      expect(html).toContain('<link rel="manifest" href="/site.webmanifest">');
      expect(html).not.toContain('rel="icon" href="data:');
    }
    const manifest = JSON.parse(read("public/site.webmanifest")) as {
      icons: { src: string; type: string }[];
    };
    expect(manifest.icons).toContainEqual(
      expect.objectContaining({ src: "/logo.svg", type: "image/svg+xml" })
    );
    expect(manifest.icons).toContainEqual(
      expect.objectContaining({ src: "/favicon-192.png", type: "image/png" })
    );
  });

  test("cabeceras con el SVG y PNG generados desde el maestro", () => {
    expect(read("src/pages/Landing.tsx")).toContain(
      '<img src="/logo.svg" alt="" width={26} height={26} />'
    );
    for (const page of PAGES) {
      expect(read(page)).toContain('<img src="/logo.svg" alt="" width="26" height="26">');
    }
    const script = read("scripts/generate-favicon.mjs");
    expect(script).toContain('readFile("public/logo.svg")');
    expect(script).toContain("public/favicon-192.png");
    expect(script).toContain("public/apple-touch-icon.png");
  });

  test("OG y correo llevan el logo nuevo, sin el anillo anterior", () => {
    const og = ogCardSvg();
    expect(og).toContain('fill="#fff4e0"');
    expect(og).toContain('fill="#ff8a00"');
    expect(og).not.toContain('dasharray="76 30"');
    const email = read("server/email.ts");
    expect(email).toContain("312,512 512,312 712,512");
    expect(email).not.toContain('dasharray="1500 600"');
  });
});
