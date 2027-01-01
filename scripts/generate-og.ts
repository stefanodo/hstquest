/*
 * Escribe las tarjetas Open Graph estáticas public/og-2027.png (ES) y
 * public/og-en-2027.png (EN), PNG 1200x630 aprobados por Stefano,
 * embebidos en server/og-images.ts. Fuera de /api/ porque
 * robots.txt bloquea /api/ y el robot de X no podía leer la
 * imagen (tarjeta gris sin preview, 1 ene 2027).
 */
import { writeFile } from "node:fs/promises";
import { OG_PNG_EN_BASE64, OG_PNG_ES_BASE64 } from "../server/og-images.js";

await writeFile("public/og-2027.png", Buffer.from(OG_PNG_ES_BASE64, "base64"));
await writeFile("public/og-en-2027.png", Buffer.from(OG_PNG_EN_BASE64, "base64"));

console.log("Tarjetas OG PNG escritas: public/og-2027.png y public/og-en-2027.png");
