/*
 * Regenera las capas del icono iOS (AppIcon.icon, Icon Composer) desde
 * resources/icon.svg: mismo anillo degradado del favicon, sin el fondo,
 * porque el fondo lo pone icon.json como fill-specializations (claro
 * predeterminado y oscuro con el diseño anterior) y el sistema aplica
 * el Liquid Glass sobre la capa. La variante clara del anillo usa
 * paradas más profundas para contrastar sobre el fondo claro. El
 * resultado es texto (JSON + SVG) y va versionado en el repo: clonar y
 * ejecutar en Xcode no necesita este script; solo hace falta si cambia
 * el anillo de resources/icon.svg.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";

const layerDir = "ios/HSTQuest/AppIcon.icon/Assets";

const source = await readFile("resources/icon.svg", "utf8");
const ring = source
  .replace(/\s*<radialGradient[\s\S]*?<\/radialGradient>/, "")
  .replace(/\s*<rect[^>]*\/>/, "");

await mkdir(layerDir, { recursive: true });
const ringLight = ring
  .replace("#ffd23e", "#f59e0b")
  .replace("#ff7a00", "#e85d04");

await writeFile(`${layerDir}/ring.svg`, ring);
await writeFile(`${layerDir}/ring-light.svg`, ringLight);

console.log("Capas del icono iOS regeneradas desde resources/icon.svg");
