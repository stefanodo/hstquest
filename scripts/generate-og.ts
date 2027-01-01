/*
 * Genera las tarjetas Open Graph estáticas public/og.png (ES) y
 * public/og-en.png (EN), 1200×630, desde el SVG de
 * server/og-card.ts en cada build, sin versionarse.
 *
 * Antes la imagen vivía en /api/og y robots.txt bloquea /api/:
 * el robot de X no podía leerla y la tarjeta preview salía gris
 * con icono genérico (1 ene 2027). Como PNG estático fuera de
 * /api/ es rastreable, rápido y con extensión .png.
 */
import sharp from "sharp";
import { ogCardSvg } from "../server/og-card.js";

await sharp(Buffer.from(ogCardSvg("es"))).png().toFile("public/og.png");
await sharp(Buffer.from(ogCardSvg("en"))).png().toFile("public/og-en.png");

console.log("Tarjetas OG PNG generadas: public/og.png y public/og-en.png");
