/*
 * Tests de la app iOS SwiftUI nativa y de su no-conflicto con la web:
 * proyecto Xcode presente, Liquid Glass del sistema, misma API de
 * Vercel, sin Capacitor y sin que ios/ entre en el despliegue web.
 */
import { test } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) => existsSync(new URL(`../${path}`, import.meta.url));

test("no queda Capacitor: ni dependencias ni configuración", () => {
  const pkg = JSON.parse(read("package.json")) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };
  assert.equal(pkg.dependencies["@capacitor/core"], undefined);
  assert.equal(pkg.dependencies["@capacitor/ios"], undefined);
  assert.equal(pkg.devDependencies["@capacitor/cli"], undefined);
  assert.equal(exists("capacitor.config.ts"), false);
  assert.equal(exists("ios/App"), false);
});

test("proyecto Xcode SwiftUI con bundle ID y Liquid Glass del sistema", () => {
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  assert.match(pbx, /PRODUCT_BUNDLE_IDENTIFIER = com\.stefanodo\.hstquest;/);
  assert.match(pbx, /MARKETING_VERSION = 1\.1\.0;/);
  assert.match(pbx, /IPHONEOS_DEPLOYMENT_TARGET = 26\.0;/);
  // App iPhone en vertical: familia iPhone (1) y solo retrato. Con
  // iPad en la familia, Xcode avisa «all interface orientations must
  // be supported» por la multitarea de iPad.
  assert.equal(pbx.match(/TARGETED_DEVICE_FAMILY = 1;/g)?.length, 2);
  assert.doesNotMatch(pbx, /TARGETED_DEVICE_FAMILY = "1,2";/);
  const plist = read("ios/HSTQuest/Info.plist");
  assert.match(plist, /UISupportedInterfaceOrientations/);
  assert.match(plist, /UIInterfaceOrientationPortrait/);
  assert.doesNotMatch(plist, /UIInterfaceOrientationLandscape/);
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /\.glassEffect\(/);
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.match(mapa, /GlassEffectContainer/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /\.buttonStyle\(\.glassProminent\)/);
});

test("la app consume la misma API de Vercel con los DTO existentes", () => {
  const api = read("ios/HSTQuest/Services/APIClient.swift");
  assert.match(api, /https:\/\/hst-quest\.vercel\.app/);
  assert.match(api, /api\/auth\/me/);
  assert.match(api, /api\/state/);
  assert.match(api, /api\/progress-photos/);
  const models = read("ios/HSTQuest/Models/Models.swift");
  assert.match(models, /struct QuestState/);
  assert.match(models, /struct ProgressPhoto/);
});

test("Sign in with Apple y HealthKit previstos sin romper la firma gratuita", () => {
  const login = read("ios/HSTQuest/Views/LoginView.swift");
  assert.match(login, /SignInWithAppleButton/);
  const auth = read("ios/HSTQuest/Services/AuthService.swift");
  assert.match(auth, /cuenta de pago/);
  assert.match(auth, /una sola cuenta HST Quest con proveedores enlazados/);
  const health = read("ios/HSTQuest/Services/HealthKitManager.swift");
  assert.match(health, /HKHealthStore/);
  // Sin entitlement de Sign in with Apple: el Personal Team gratuito no
  // puede firmarlo; se añade al pagar la membresía.
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  assert.doesNotMatch(pbx, /com\.apple\.developer\.appleid/);
  const plist = read("ios/HSTQuest/Info.plist");
  assert.match(plist, /NSHealthShareUsageDescription/);
  assert.match(plist, /NSCameraUsageDescription/);
});

test("pantallas principales y tests Swift de la lógica HST", () => {
  for (const view of ["LoginView", "MapaView", "MisionView", "HeroeView", "AjustesView"]) {
    assert.equal(exists(`ios/HSTQuest/Views/${view}.swift`), true, view);
  }
  const logic = read("ios/HSTQuest/Models/HSTLogic.swift");
  assert.match(logic, /\[70, 76, 82, 88, 94, 100\]/);
  const tests = read("ios/HSTQuestTests/HSTLogicTests.swift");
  assert.match(tests, /cicloCompletoTiene18Sesiones/);
});

test("Vercel no despliega la app iOS: ios/ fuera del build web", () => {
  assert.match(read(".vercelignore"), /^ios\/$/m);
  const vercel = JSON.parse(read("vercel.json")) as {
    buildCommand: string;
    outputDirectory: string;
  };
  assert.equal(vercel.buildCommand, "npm run build");
  assert.equal(vercel.outputDirectory, "dist");
  assert.match(read(".dockerignore"), /^ios$/m);
});

test("el README documenta SwiftUI, cuenta gratuita y Sign in with Apple", () => {
  const readme = read("README.md");
  assert.match(readme, /## App iOS SwiftUI nativa/);
  assert.match(readme, /com\.stefanodo\.hstquest/);
  assert.match(readme, /7 días/);
  assert.match(readme, /Sign in with Apple/);
  assert.match(readme, /Liquid Glass del sistema/);
  assert.doesNotMatch(readme, /Capacitor/);
});

test("el proyecto es iOS, no macOS: SDKROOT iphoneos y destino compatible con iOS 27.4", () => {
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  // Sin SDKROOT, Xcode trata el target como app de Mac («My Mac») y el
  // iPhone aparece como destino incompatible.
  assert.equal(pbx.match(/SDKROOT = iphoneos;/g)?.length, 2);
  assert.match(pbx, /SUPPORTED_PLATFORMS = "iphoneos iphonesimulator";/);
  assert.doesNotMatch(pbx, /SDKROOT = macosx/);
  // Deployment target 26.0 (Liquid Glass) <= iOS 27.4 del dispositivo.
  const targets = [...pbx.matchAll(/IPHONEOS_DEPLOYMENT_TARGET = ([0-9.]+);/g)].map((m) => Number(m[1]));
  assert.ok(targets.length >= 2);
  assert.ok(targets.every((v) => v <= 27.4));
  const scheme = read("ios/HSTQuest.xcodeproj/xcshareddata/xcschemes/HSTQuest.xcscheme");
  assert.match(scheme, /BlueprintName = "HSTQuest"/);
});

test("icono versionado en el repo: AppIcon.icon sin paso de generación", () => {
  // El PNG del appiconset clásico no viajaba en el repo (binario fuera
  // del snapshot) y Xcode avisaba de que no existía al clonar. El icono
  // es ahora un paquete Icon Composer (icon.json + capa SVG, texto),
  // con el Liquid Glass del sistema y sin generar nada antes de Run.
  const icon = JSON.parse(read("ios/HSTQuest/AppIcon.icon/icon.json")) as {
    groups: { layers: { "image-name": string; glass: boolean }[] }[];
    "supported-platforms": { squares: string };
  };
  assert.equal(icon["supported-platforms"].squares, "shared");
  const layer = icon.groups[0].layers[0];
  assert.equal(layer.glass, true);
  assert.equal(exists(`ios/HSTQuest/AppIcon.icon/Assets/${layer["image-name"]}`), true);
  const ring = read(`ios/HSTQuest/AppIcon.icon/Assets/${layer["image-name"]}`);
  assert.match(ring, /viewBox="0 0 1024 1024"/);
  assert.doesNotMatch(ring, /<rect/);
  // Sin appiconset clásico ni PNG ignorado: nada que generar al clonar.
  assert.equal(exists("ios/HSTQuest/Assets.xcassets/AppIcon.appiconset"), false);
  assert.doesNotMatch(read("ios/.gitignore"), /AppIcon-1024/);
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  assert.equal(pbx.match(/ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;/g)?.length, 2);
});

test("compilación limpia: sin opcional anidado ni avisos de orientaciones/Info.plist", () => {
  // Error real en el Mac de Stefano (27 dic 2026): «Value of optional
  // type 'String?' must be unwrapped» en GIDConfiguration. Causa: sin
  // tipo explícito, compactMap { $0 } infería [String?] y guard let
  // solo desempaquetaba un nivel del opcional anidado.
  const auth = read("ios/HSTQuest/Services/AuthService.swift");
  assert.match(auth, /let candidates: \[String\] = \[config\?\.googleIosClientId, plistClientId\]/);
  assert.match(auth, /guard let clientId = candidates\.first\(where: \{ Self\.isRealClientId\(\$0\) \}\) else/);
  assert.doesNotMatch(auth, /clientID: clientId!/);
  assert.doesNotMatch(auth, /serverClientID: serverClientId!/);
  // Orientaciones: app iPhone en vertical a pantalla completa, sin el
  // aviso «all interface orientations must be supported».
  const plist = read("ios/HSTQuest/Info.plist");
  assert.match(plist, /<key>UIRequiresFullScreen<\/key>\s*<true\/>/);
  assert.match(plist, /UIInterfaceOrientationPortrait/);
  assert.doesNotMatch(plist, /UIInterfaceOrientationLandscape/);
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  assert.equal(pbx.match(/TARGETED_DEVICE_FAMILY = 1;/g)?.length, 2);
  // Info.plist fuera de Copy Bundle Resources: el grupo sincronizado lo
  // incluía como recurso pese a ser el INFOPLIST_FILE del target.
  assert.match(pbx, /PBXFileSystemSynchronizedBuildFileExceptionSet/);
  assert.match(pbx, /membershipExceptions = \(\s*Info\.plist,\s*\);/);
  assert.match(pbx, /INFOPLIST_FILE = HSTQuest\/Info\.plist;/);
  // La firma no se versiona: DEVELOPMENT_TEAM vacío a propósito, cada
  // Mac elige su Personal Team (paso exacto en el README).
  assert.match(pbx, /DEVELOPMENT_TEAM = "";/);
  assert.match(read("README.md"), /Signing for/);
});
