/*
 * Genera el icono de iOS desde resources/*.svg con sharp.
 * Los PNG resultantes no se versionan (binarios); se regeneran en el Mac
 * con `npm run ios:assets` antes de abrir Xcode. Fuente: el mismo anillo
 * degradado del favicon, sobre el fondo Liquid Glass oscuro de la app.
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const iconDir = "ios/HSTQuest/Assets.xcassets/AppIcon.appiconset";

await mkdir(iconDir, { recursive: true });

await sharp("resources/icon.svg").resize(1024, 1024).png().toFile(`${iconDir}/AppIcon-1024.png`);



console.log("Icono iOS generado desde resources/");
