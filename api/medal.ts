import sharp from "sharp";
import { participationMedalSvg } from "../server/medal-card.js";

/*
 * Medalla de participación de HST Quest como PNG: la imagen que va
 * dentro del correo justificante de baja. Pública y cacheable,
 * como la tarjeta social de /api/og.
 */

interface MedalResponse {
  setHeader(name: string, value: string): void;
  status(code: number): MedalResponse;
  send(body: Buffer): void;
}

let cached: Buffer | undefined;

export default async function handler(
  _req: unknown,
  res: MedalResponse,
): Promise<void> {
  if (!cached) {
    cached = await sharp(Buffer.from(participationMedalSvg())).png().toBuffer();
  }
  res.setHeader("Content-Type", "image/png");
  res.setHeader(
    "Cache-Control",
    "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
  );
  res.status(200).send(cached);
}
