/*
 * Genera icono y splash de iOS desde resources/*.svg con sharp.
 * Los PNG resultantes no se versionan (binarios); se regeneran en el Mac
 * con `npm run ios:assets` antes de abrir Xcode. Fuente: el mismo anillo
 * degradado del favicon, sobre el fondo Liquid Glass oscuro de la app.
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const iconDir = "ios/App/App/Assets.xcassets/AppIcon.appiconset";
const splashDir = "ios/App/App/Assets.xcassets/Splash.imageset";

await mkdir(iconDir, { recursive: true });
await mkdir(splashDir, { recursive: true });

await sharp("resources/icon.svg").resize(1024, 1024).png().toFile(`${iconDir}/AppIcon-512@2x.png`);

for (const name of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) {
  await sharp("resources/splash.svg").resize(2732, 2732).png().toFile(`${splashDir}/${name}`);
}

console.log("Icono y splash iOS generados desde resources/");
