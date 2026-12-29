/*
 * Genera los favicon PNG que declara el HTML: el anillo degradado de
 * HST Quest sobre fondo oscuro, el mismo arte de resources/icon.svg.
 *
 * Por qué PNG y no el SVG en data: URI que había: Google Search solo
 * muestra favicon en resultados si es un fichero rastreable en formato
 * raster admitido (PNG/ICO/JPEG...; SVG no está en su lista), cuadrado
 * y en una URL estable. Con el data: URI Google enseñaba el globo
 * genérico aunque la pestaña del navegador sí mostraba el anillo.
 *
 * El SVG va incrustado aquí porque .vercelignore excluye resources/
 * del despliegue web y el build de Vercel no puede leerlo de ahí.
 * Los PNG se generan en cada build (npm run build) y no se versionan:
 * el repo sigue siendo solo texto. 192×192 es múltiplo de 48, como
 * recomienda Google; 180×180 es el tamaño de apple-touch-icon.
 */
import sharp from "sharp";

const source = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffd23e"/>
      <stop offset="1" stop-color="#ff7a00"/>
    </linearGradient>
    <radialGradient id="bg" cx="0.3" cy="0.2" r="1.1">
      <stop offset="0" stop-color="#1b2140"/>
      <stop offset="1" stop-color="#0b0e1a"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="512" cy="512" r="300" fill="none" stroke="url(#g)" stroke-width="112" stroke-linecap="round" stroke-dasharray="1500 600" transform="rotate(-90 512 512)"/>
</svg>`);

await sharp(source).resize(192, 192).png().toFile("public/favicon-192.png");
await sharp(source)
  .resize(180, 180)
  .png()
  .toFile("public/apple-touch-icon.png");

console.log("Favicon PNG generados");
