/*
 * Genera los PNG que la plataforma exige desde el SVG maestro
 * public/logo.svg (columnas griegas crema con chevrones ámbar juntos; copias
 * idénticas en resources/icon.svg y brand/): favicon-192.png para
 * Google Search, que solo muestra favicon en resultados si es un
 * fichero rastreable en formato raster admitido (PNG/ICO/JPEG...;
 * SVG no está en su lista), cuadrado y en URL estable, y
 * apple-touch-icon.png 180×180 para iOS. El navegador usa el SVG
 * vectorial declarado en el HTML, que no se pixela a ningún tamaño;
 * estos PNG son solo el respaldo raster y se generan en cada build
 * (npm run build), sin versionarse: el repo sigue siendo solo texto.
 * 192×192 es múltiplo de 48, como recomienda Google.
 */
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const source = await readFile("public/logo.svg");

await sharp(source).resize(192, 192).png().toFile("public/favicon-192.png");
await sharp(source)
  .resize(180, 180)
  .png()
  .toFile("public/apple-touch-icon.png");

console.log("Favicon PNG generados desde public/logo.svg");
