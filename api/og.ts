import sharp from "sharp";
import { ogCardSvg, type OgLanguage } from "../server/og-card.js";

/*
 * Imagen Open Graph de HST Quest: PNG 1200×630 generado desde el
 * SVG de server/og-card.ts. Es la tarjeta que se ve al compartir
 * https://hstquest.com (español) y https://hstquest.com/en
 * (inglés, con ?lang=en) en WhatsApp, X, Telegram y compañía:
 * cada URL comparte la tarjeta en su idioma.
 */

interface OgRequest {
  url?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface OgResponse {
  setHeader(name: string, value: string): void;
  status(code: number): OgResponse;
  send(body: Buffer): void;
}

const cached = new Map<OgLanguage, Buffer>();

function languageOf(req: OgRequest): OgLanguage {
  const fromQuery = req.query?.lang;
  if (fromQuery === "en") return "en";
  if (req.url) {
    try {
      const lang = new URL(req.url, "https://hstquest.com").searchParams.get("lang");
      if (lang === "en") return "en";
    } catch {
      /* URL rara: tarjeta en español, el idioma por defecto. */
    }
  }
  return "es";
}

export default async function handler(
  req: OgRequest,
  res: OgResponse,
): Promise<void> {
  const lang = languageOf(req ?? {});
  let png = cached.get(lang);
  if (!png) {
    png = await sharp(Buffer.from(ogCardSvg(lang))).png().toBuffer();
    cached.set(lang, png);
  }
  res.setHeader("Content-Type", "image/png");
  res.setHeader(
    "Cache-Control",
    "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
  );
  res.status(200).send(png);
}
