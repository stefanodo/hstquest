/*
 * Regenera las capas del icono iOS (AppIcon.icon, Icon Composer) desde
 * resources/icon.svg: las columnas griegas crema con chevrones ámbar juntos, sin el fondo,
 * porque el fondo lo pone icon.json como fill-specializations (claro
 * blanco predeterminado, oscuro azul noche y tintado monocromo) y el sistema aplica el Liquid
 * Glass sobre la capa. La variante clara lleva los montantes en azul
 * noche para contrastar sobre el fondo claro; los chevrones conservan
 * el ámbar plano de marca. El resultado es texto (JSON + SVG) y va
 * versionado en el repo: clonar y ejecutar en Xcode no necesita este
 * script; solo hace falta si cambia el logo de resources/icon.svg.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";

const layerDir = "ios/HSTQuest/AppIcon.icon/Assets";

const source = await readFile("resources/icon.svg", "utf8");
const logo = source
  .replace(/\s*role="img" aria-labelledby="title"/, "")
  .replace(/\s*<title[^<]*<\/title>/, "")
  .replace(/\s*<rect[^>]*\/>/, "");

await mkdir(layerDir, { recursive: true });
const logoLight = logo.replaceAll("#fff4e0", "#14182e");

await writeFile(`${layerDir}/ring.svg`, logo);
await writeFile(`${layerDir}/ring-light.svg`, logoLight);
// Tintado: monocromo por luminancia — columnas blancas y chevrones
// en grises más oscuros (#bdbdbd/#8a8a8a) para que el sistema los
// tiña sin fundirlos entre sí ni con las columnas.
const logoTinted = logo
  .replaceAll("#fff4e0", "#ffffff")
  .replaceAll('fill="#ffd23e"', 'fill="#bdbdbd"')
  .replaceAll('fill="#ff8a00"', 'fill="#8a8a8a"');
await writeFile(`${layerDir}/logo-mono.svg`, logoTinted);

console.log("Capas del icono iOS regeneradas desde resources/icon.svg");
