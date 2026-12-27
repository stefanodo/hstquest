/*
 * Regenera la capa del icono iOS (AppIcon.icon, Icon Composer) desde
 * resources/icon.svg: mismo anillo degradado del favicon, sin el fondo,
 * porque el fondo lo pone icon.json como fill y el sistema aplica el
 * Liquid Glass sobre la capa. El resultado es texto (JSON + SVG) y va
 * versionado en el repo: clonar y ejecutar en Xcode no necesita este
 * script; solo hace falta si cambia el anillo de resources/icon.svg.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";

const layerDir = "ios/HSTQuest/AppIcon.icon/Assets";

const source = await readFile("resources/icon.svg", "utf8");
const ring = source
  .replace(/\s*<radialGradient[\s\S]*?<\/radialGradient>/, "")
  .replace(/\s*<rect[^>]*\/>/, "");

await mkdir(layerDir, { recursive: true });
await writeFile(`${layerDir}/ring.svg`, ring);

console.log("Capa del icono iOS regenerada desde resources/icon.svg");
