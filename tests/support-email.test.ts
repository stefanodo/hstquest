import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "../src/lib/support";
import { openApiDocument } from "../server/openapi";

/*
 * Correo de soporte oficial support@hstquest.com (Zoho Mail sobre
 * el dominio propio): canal público de contacto en la landing, el
 * método, la 404, Ajustes web e iOS, datos estructurados y OpenAPI.
 * Sin página de contacto personal.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("correo de soporte", () => {
  test("la constante es el correo del dominio y su mailto", () => {
    expect(SUPPORT_EMAIL).toBe("support@hstquest.com");
    expect(SUPPORT_MAILTO).toBe("mailto:support@hstquest.com");
  });

  test("landing, 404 y Ajustes web enlazan el soporte", () => {
    for (const page of ["src/pages/Landing.tsx", "src/pages/NotFound.tsx", "src/pages/AjustesPage.tsx"]) {
      expect(read(page)).toContain("SUPPORT_MAILTO");
      expect(read(page)).toContain("SUPPORT_EMAIL");
    }
    expect(read("src/i18n/locales/es/landing.ts")).toContain('support: "Soporte"');
    expect(read("src/i18n/locales/en/landing.ts")).toContain('support: "Support"');
  });

  test("páginas del método y datos estructurados llevan el correo", () => {
    expect(read("public/metodo-hst.html")).toContain("mailto:support@hstquest.com");
    expect(read("public/metodo-hst.html")).toContain("Soporte: support@hstquest.com");
    expect(read("public/en/hst-method.html")).toContain("Support: support@hstquest.com");
    expect(read("index.html")).toContain('"email":"support@hstquest.com"');
    expect(read("en.html")).toContain('"email":"support@hstquest.com"');
  });

  test("el enlace de soporte se lee en claro y en oscuro", () => {
    const css = read("src/styles.css");
    // Color propio por modo, no el azul/morado por defecto del navegador.
    expect(css).toContain("--link:#ffb020");
    expect(css).toContain("--link:#9a4a00");
    expect(css).toContain("a.support-link{display:inline-flex");
    expect(css).toContain("color:var(--link)");
    expect(css).toContain("text-decoration:none");
    expect(css).toContain("a.support-link:visited{color:var(--link)}");
    for (const page of ["src/pages/Landing.tsx", "src/pages/NotFound.tsx", "src/pages/AjustesPage.tsx"]) {
      expect(read(page)).toContain('className="support-link" href={SUPPORT_MAILTO}');
    }
    // El pie de la landing lleva el mismo estilo en método y abrir la app.
    const landing = read("src/pages/Landing.tsx");
    expect(landing).toContain('className="support-link" href={methodHref}');
    // El enlace del método en la cabecera va sin el punto; los demás lo llevan.
    // El punto solo se genera en enlaces sin no-dot: no hay ::before que
    // ocultar después, así que no puede reaparecer por especificidad ni
    // por orden de reglas. Y la pastilla va en fila, sin heredar la
    // columna del menú flotante (nav a) que apilaba el punto sobre el texto.
    expect(landing).toContain('className="support-link no-dot" href={methodHref}');
    expect(landing.match(/support-link no-dot/g)).toHaveLength(1);
    expect(css).toContain("a.support-link:not(.no-dot)::before");
    expect(css).not.toContain("a.support-link::before");
    expect(css).not.toContain("a.support-link.no-dot::before");
    expect(css).toContain("a.support-link{display:inline-flex;flex-direction:row");
    expect(landing).toContain('className="support-link" to="/login"');
  });

  test("OpenAPI, correo de borrado e iOS usan el mismo canal, sin nombre personal", () => {
    const doc = openApiDocument() as { info: { contact?: { email?: string } } };
    expect(doc.info.contact?.email).toBe("support@hstquest.com");
    const email = read("server/email.ts");
    expect(email).toContain("support@hstquest.com");
    expect(email).not.toContain("— Stefano");
    expect(read("ios/HSTQuest/Views/AjustesView.swift")).toContain("mailto:support@hstquest.com");
    expect(read("ios/HSTQuest/Localizable.xcstrings")).toContain("Support: support@hstquest.com");
  });
});
