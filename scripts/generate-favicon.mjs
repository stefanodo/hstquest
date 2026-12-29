/*
 * Genera los favicon PNG que declara el HTML desde resources/icon.svg
 * (el mismo anillo degradado del icono iOS).
 *
 * Por qué PNG y no el SVG en data: URI que había: Google Search solo
 * muestra favicon en resultados si es un fichero rastreable en formato
 * raster admitido (PNG/ICO/JPEG...; SVG no está en su lista), cuadrado
 * y en una URL estable. Con el data: URI Google enseñaba el globo
 * genérico aunque la pestaña del navegador sí mostraba el anillo.
 *
 * Los PNG se generan en cada build (npm run build) y no se versionan:
 * el repo sigue siendo solo texto y la fuente única es el SVG.
 * 192×192 es múltiplo de 48, como recomienda Google; 180×180 es el
 * tamaño de apple-touch-icon.
 */
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const source = await readFile("resources/icon.svg");

await sharp(source).resize(192, 192).png().toFile("public/favicon-192.png");
await sharp(source)
  .resize(180, 180)
  .png()
  .toFile("public/apple-touch-icon.png");

console.log("Favicon PNG generados desde resources/icon.svg");
