import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import handler from "../api/og";
import { OG_IMAGE_URL, OG_IMAGE_URL_EN, ogCardSvg } from "../server/og-card";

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
        'property="og:image" content="https://hstquest.com/api/og"',
      );
      expect(html).toContain('property="og:image:width" content="1200"');
      expect(html).toContain('property="og:image:height" content="630"');
      expect(html).toContain(
        'name="twitter:card" content="summary_large_image"',
      );
      expect(html).toContain(
        'name="twitter:image" content="https://hstquest.com/api/og"',
      );
      expect(html).not.toContain("vercel.app");
    }
    const landing = read("index.html");
    expect(landing).toContain('rel="canonical" href="https://hstquest.com/"');
    expect(landing).toContain('property="og:url" content="https://hstquest.com/"');
    expect(landing).toContain('"image":"https://hstquest.com/api/og"');
  });

  test("el SVG de la tarjeta lleva el pitch y el dominio, sin vercel", () => {
    const svg = ogCardSvg();
    expect(svg).toContain('width="1200"');
    expect(svg).toContain('height="630"');
    expect(svg).toContain("<title>HST Quest — HST sin la libreta.");
    expect(svg).toContain("GRATIS · hstquest.com</title>");
    // Sin <text>: Vercel no tiene fuentes y saldría en cajitas.
    expect(svg).not.toContain("<text");
    expect(svg).not.toContain("vercel");
    expect(OG_IMAGE_URL).toBe("https://hstquest.com/api/og");
  });

  test("la tarjeta en inglés lleva su pitch y su URL", () => {
    const svg = ogCardSvg("en");
    expect(svg).toContain(
      "<title>HST Quest — HST without the notebook. FREE · hstquest.com</title>"
    );
    expect(svg).not.toContain("<text");
    expect(svg).not.toContain("vercel");
    expect(OG_IMAGE_URL_EN).toBe("https://hstquest.com/api/og?lang=en");
    const en = read("en.html");
    expect(en).toContain(
      'name="twitter:image" content="https://hstquest.com/api/og?lang=en"'
    );
    expect(en).toContain('"image":"https://hstquest.com/api/og?lang=en"');
    const methodEn = read("public/en/hst-method.html");
    expect(methodEn).toContain(
      'property="og:image" content="https://hstquest.com/api/og?lang=en"'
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
