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
  // Orientaciones: app iPhone en vertical, sin el aviso «all
  // interface orientations must be supported» (era por la multitarea
  // de iPad; con TARGETED_DEVICE_FAMILY = 1 no aplica) y sin
  // UIRequiresFullScreen, deprecado desde iOS 26.
  const plist = read("ios/HSTQuest/Info.plist");
  assert.doesNotMatch(plist, /UIRequiresFullScreen/);
  assert.match(plist, /UIInterfaceOrientationPortrait/);
  assert.doesNotMatch(plist, /UIInterfaceOrientationLandscape/);
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  assert.equal(pbx.match(/TARGETED_DEVICE_FAMILY = 1;/g)?.length, 2);
  // Info.plist fuera de Copy Bundle Resources: el grupo sincronizado lo
  // incluía como recurso pese a ser el INFOPLIST_FILE del target.
  assert.match(pbx, /PBXFileSystemSynchronizedBuildFileExceptionSet/);
  assert.match(pbx, /membershipExceptions = \(\s*HSTQuest\.entitlements,\s*Info\.plist,\s*\);/);
  assert.match(pbx, /INFOPLIST_FILE = HSTQuest\/Info\.plist;/);
  // La firma no se versiona: DEVELOPMENT_TEAM vacío a propósito, cada
  // Mac elige su Personal Team (paso exacto en el README).
  assert.match(pbx, /DEVELOPMENT_TEAM = "";/);
  assert.match(read("README.md"), /Signing for/);
  // Error real en el Mac de Stefano (27 dic 2026): «Value of type
  // 'Int' has no member 'data'» en APIClient. El parámetro session:
  // Int de uploadProgressPhoto sombreaba la URLSession del cliente.
  const api = read("ios/HSTQuest/Services/APIClient.swift");
  assert.match(api, /imageData: Data, cycle: Int, block: Int, sessionIndex: Int/);
  assert.doesNotMatch(api, /block: Int, session: Int/);
  assert.match(api, /\("session", sessionIndex\)/);
  const appState = read("ios/HSTQuest/AppState.swift");
  assert.match(appState, /sessionIndex: session\.idx/);
});

test("guardado iOS completo: regenStart siempre presente, null si no hay regeneración", () => {
  // Error real en el iPhone de Stefano al completar la sesión:
  // «regenStart: Invalid input: expected string, received undefined».
  // La codificación sintetizada de Swift omite los opcionales nil; el
  // DTO (server/dtos.ts) exige la clave string|null, como la web.
  const models = read("ios/HSTQuest/Models/Models.swift");
  assert.match(models, /try container\.encode\(regenStart, forKey: \.regenStart\)/);
  assert.doesNotMatch(models, /encodeIfPresent\(regenStart/);
  for (const key of ["profile", "exercises", "progress", "xp", "weightLogs", "phase", "theme", "createdAt"]) {
    assert.match(models, new RegExp(`container\\.encode\\(${key}, forKey: \\.${key}\\)`));
  }
  const swiftTests = read("ios/HSTQuestTests/HSTLogicTests.swift");
  assert.match(swiftTests, /estadoSeCodificaCompletoConRegenStartNulo/);
  assert.match(swiftTests, /regenStart..:null/);
});

test("foto de perfil iOS con la precedencia de la web, visible en Mapa, Héroe y Ajustes", () => {
  const models = read("ios/HSTQuest/Models/Models.swift");
  assert.match(models, /var avatarPath: String\? \{ avatarUrl \?\? picture \}/);
  assert.match(models, /var initials: String/);
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /struct AvatarView/);
  assert.match(glass, /AsyncImage\(url: url\)/);
  for (const view of ["MapaView", "HeroeView", "AjustesView"]) {
    assert.match(read(`ios/HSTQuest/Views/${view}.swift`), /AvatarView\(user: app\.user, url: app\.avatarURL/);
  }
  const appState = read("ios/HSTQuest/AppState.swift");
  assert.match(appState, /var avatarURL: URL\? \{ api\.assetURL\(user\?\.avatarPath\) \}/);
});

test("paridad visual con la web: actividad, medallas, peso y jefes RM", () => {
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.match(mapa, /ActivityRing/);
  assert.match(mapa, /Text\("Semana"\)/);
  assert.match(mapa, /Text\("Ciclo"\)/);
  assert.match(mapa, /Text\("Peso"\)/);
  assert.match(mapa, /sesiones del ciclo/);
  assert.match(mapa, /Racha de/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /SectionHead\(\s*title: "Medallas"/);
  assert.match(heroe, /medal\.fill/);
  assert.match(heroe, /StatTile\(value:.*Sesiones/);
  assert.match(heroe, /Archivo fotográfico/);
  assert.match(heroe, /Primera · Sesión/);
  assert.match(heroe, /Peso corporal/);
  assert.match(heroe, /Registrar/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /Derrotar al jefe/);
  assert.match(mision, /\.disabled\(doneSets < totalSets\)/);
  assert.match(mision, /Tren superior/);
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  assert.match(ajustes, /15RM/);
  assert.match(ajustes, /Apple Health/);
  const logic = read("ios/HSTQuest/Models/HSTLogic.swift");
  assert.match(logic, /static func medals/);
  assert.match(logic, /static func streakWeeks/);
  assert.match(logic, /static func regenStatus/);
});

test("paridad Ajustes y foto: formulario web, cambiar/quitar foto", () => {
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  for (const text of [
    "Nombre del héroe", "Variante del ciclo", "Completo 15/10/5", "Corto 10/5",
    "Bloque de negativas", "Activado", "Desacondicionamiento (días de regeneración)",
    "días, entre 9 y 14 sin entrenar", "Apariencia", "Auto", "Claro", "Oscuro",
    "Guardar cambios", "Salir",
  ]) {
    assert.match(ajustes, new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(ajustes, /Slider\(value: \$decond, in: 9\.\.\.14, step: 1\)/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /PhotosPicker/);
  assert.match(heroe, /Cambiar foto/);
  assert.match(heroe, /Quitar foto/);
  assert.match(heroe, /Foto propia\. Si la quitas, vuelves a tu foto de Google\./);
  const api = read("ios/HSTQuest/Services/APIClient.swift");
  assert.match(api, /api\/avatar/);
  assert.match(api, /multipart\/form-data/);
  const appState = read("ios/HSTQuest/AppState.swift");
  assert.match(appState, /func saveSettings/);
  assert.match(appState, /structureChanged/);
});

test("paridad funcional completa: setup, fotos de progreso, ciclo siguiente, reinicio y animación", () => {
  const setup = read("ios/HSTQuest/Views/SetupView.swift");
  for (const text of ["Prepara la aventura.", "Empezar la aventura", "Probar primero con el ejemplo", "Sentadilla", "Peso muerto"]) {
    assert.match(setup, new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const content = read("ios/HSTQuest/ContentView.swift");
  assert.match(content, /app\.quest == nil \{\s*SetupView\(\)/);
  const api = read("ios/HSTQuest/Services/APIClient.swift");
  assert.match(api, /uploadProgressPhoto/);
  assert.match(api, /deleteProgressPhoto/);
  const appState = read("ios/HSTQuest/AppState.swift");
  for (const fn of ["createQuest", "startNextCycle", "resetQuest", "uploadProgressPhoto", "deleteProgressPhoto"]) {
    assert.match(appState, new RegExp(`func ${fn}`));
  }
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.match(mapa, /sessionDetail/);
  assert.match(mapa, /Añadir foto de esta sesión/);
  assert.match(mapa, /Empezar el ciclo/);
  assert.match(mapa, /Terminar la regeneración antes/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /Jefe derrotado/);
  assert.match(mision, /Tomar foto de progreso/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /PhotoViewerView/);
  assert.match(heroe, /Exportar historial CSV/);
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  assert.match(ajustes, /Reiniciar HST Quest/);
  assert.match(ajustes, /Ejercicio propio/);
  assert.match(ajustes, /Quitar ejercicio/);
  // Gráficos animados estilo Fitness: anillos y barras con spring.
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /withAnimation\(\.spring/);
  assert.match(mapa, /chartAnimated/);
});

test("login iOS con modo demo cuando la API lo activa, como la web", () => {
  const login = read("ios/HSTQuest/Views/LoginView.swift");
  assert.match(login, /demoEnabled == true/);
  assert.match(login, /Entrar en modo demo/);
  assert.match(read("ios/HSTQuest/Services/APIClient.swift"), /api\/auth\/demo/);
});
