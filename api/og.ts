import sharp from "sharp";
import { ogCardSvg } from "../server/og-card.js";

/*
 * Imagen Open Graph de HST Quest: PNG 1200×630 generado desde el
 * SVG de server/og-card.ts. Es la tarjeta que se ve al compartir
 * https://hstquest.com en WhatsApp, X, Telegram y compañía.
 */

interface OgResponse {
  setHeader(name: string, value: string): void;
  status(code: number): OgResponse;
  send(body: Buffer): void;
}

let cached: Buffer | null = null;

export default async function handler(
  _req: unknown,
  res: OgResponse,
): Promise<void> {
  if (!cached) {
    cached = await sharp(Buffer.from(ogCardSvg())).png().toBuffer();
  }
  res.setHeader("Content-Type", "image/png");
  res.setHeader(
    "Cache-Control",
    "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
  );
  res.status(200).send(cached);
}
