import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { createHash } from "node:crypto";
import handler from "../api/og";
import { OG_IMAGE_URL, OG_IMAGE_URL_EN, ogCardSvg } from "../server/og-card";
import { OG_PNG_EN_BASE64, OG_PNG_ES_BASE64 } from "../server/og-images";

/*
 * Tarjeta social al compartir hstquest.com: imagen Open Graph
 * grande con el pitch, canonical y og:url en el dominio propio
 * y ningún rastro de vercel.app en lo que se comparte.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("tarjeta social de hstquest.com", () => {
  test("landing y método comparten imagen grande del dominio propio", () => {
    for (const page of ["index.html", "public/metodo-hst.html"]) {
      const html = read(page);
      expect(html).toContain(
        'property="og:image" content="https://hstquest.com/og-2027.png"',
      );
      expect(html).toContain('property="og:image:width" content="1200"');
      expect(html).toContain('property="og:image:height" content="630"');
      expect(html).toContain(
        'name="twitter:card" content="summary_large_image"',
      );
      expect(html).toContain(
        'name="twitter:image" content="https://hstquest.com/og-2027.png"',
      );
      expect(html).not.toContain("vercel.app");
    }
    const landing = read("index.html");
    expect(landing).toContain('rel="canonical" href="https://hstquest.com/"');
    expect(landing).toContain('property="og:url" content="https://hstquest.com/"');
    expect(landing).toContain('"image":"https://hstquest.com/og-2027.png"');
  });

  test("el SVG de la tarjeta lleva el pitch y el dominio, sin vercel", () => {
    const svg = ogCardSvg();
    expect(svg).toContain('width="1200"');
    expect(svg).toContain('height="630"');
    expect(svg).toContain("<title>HST Quest — Adiós a tu libreta.");
    expect(svg).toContain("GRATIS · hstquest.com</title>");
    // Sin <text>: Vercel no tiene fuentes y saldría en cajitas.
    expect(svg).not.toContain("<text");
    expect(svg).not.toContain("vercel");
    // Puntos clave + QR a hstquest.com en la tarjeta.
    expect(svg).toContain('x="1012" y="452"');
    expect(OG_IMAGE_URL).toBe("https://hstquest.com/og-2027.png");
  });

  test("la tarjeta en inglés lleva su pitch y su URL", () => {
    const svg = ogCardSvg("en");
    expect(svg).toContain(
      "<title>HST Quest — Say goodbye to your notebook. FREE · hstquest.com</title>"
    );
    expect(svg).not.toContain("<text");
    expect(svg).not.toContain("vercel");
    expect(OG_IMAGE_URL_EN).toBe("https://hstquest.com/og-en-2027.png");
    const en = read("en.html");
    expect(en).toContain(
      'name="twitter:image" content="https://hstquest.com/og-en-2027.png"'
    );
    expect(en).toContain('"image":"https://hstquest.com/og-en-2027.png"');
    const methodEn = read("public/en/hst-method.html");
    expect(methodEn).toContain(
      'property="og:image" content="https://hstquest.com/og-en-2027.png"'
    );
  });


  test("la imagen OG es PNG estático fuera de /api/ (robots bloquea /api/ y X salía sin preview)", () => {
    const robots = read("public/robots.txt");
    expect(robots).toContain("Disallow: /api/");
    for (const page of [
      "index.html",
      "en.html",
      "public/metodo-hst.html",
      "public/en/hst-method.html",
      "public/culturismo-clasico-hst.html",
      "public/en/classic-bodybuilding-hst.html",
    ]) {
      const html = read(page);
      expect(html).not.toContain("hstquest.com/api/og");
      expect(html).toMatch(/og(-en)?-2027\.png/);
    }
    const pkg = JSON.parse(read("package.json")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts.build).toContain("scripts/generate-og.ts");
    expect(read(".gitignore")).toContain("public/og-2027.png");
    // PNG con el logo nuevo de columnas (2 ene 2027, develop) sobre
    // el diseño aprobado el 1 ene (anillos casi completos en curva,
    // motivo monocromático nuevo detrás): hash fijado.
    const sha = (b64: string) =>
      createHash("sha256").update(Buffer.from(b64, "base64")).digest("hex");
    expect(sha(OG_PNG_ES_BASE64)).toBe(
      "ce4f8e6453a13d804c8027364af7966a5bdfa1877be01827674d2effacf394fb",
    );
    expect(sha(OG_PNG_EN_BASE64)).toBe(
      "9980a06f89d4a9fe4976bebcbbc6f509f7bb293e6afd7411376a1a99c5c0ebea",
    );
  });

  test("el endpoint sirve un PNG de verdad en cada idioma", async () => {
    const headers = new Map<string, string>();
    let status = 0;
    let body: Buffer | null = null;
    const res = {
      setHeader: (name: string, value: string) => headers.set(name, value),
      status: (code: number) => {
        status = code;
        return res;
      },
      send: (buf: Buffer) => {
        body = buf;
      },
    };
    await handler({ url: "/api/og?lang=en" }, res);
    expect(status).toBe(200);
    expect(headers.get("Content-Type")).toBe("image/png");
    expect(body).not.toBeNull();
    // Firma PNG: 89 50 4E 47
    expect([...(body as unknown as Buffer).subarray(0, 4)]).toEqual([
      0x89, 0x50, 0x4e, 0x47,
    ]);
    expect((body as unknown as Buffer).length).toBeGreaterThan(10_000);
  });
});
