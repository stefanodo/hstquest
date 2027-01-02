/*
 * Tests de la app iOS SwiftUI nativa y de su no-conflicto con la web:
 * proyecto Xcode presente, Liquid Glass del sistema, misma API de
 * Vercel, sin Capacitor y sin que ios/ entre en el despliegue web.
 */
import { test } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) => existsSync(new URL(`../${path}`, import.meta.url));

test("ningún literal de string Swift queda partido entre líneas sin cerrar", () => {
  // Regresión v1.10.1: MapaView partía un Text("\\(…) · \\(weekend
  // ? … : …)") en tres líneas y Xcode daba «Unterminated string
  // literal» en cascada. Swift solo permite saltos dentro de
  // literales multilínea con triple comilla.
  const swiftFiles: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".swift")) swiftFiles.push(path);
    }
  };
  walk("ios");
  assert.ok(swiftFiles.length > 0);
  for (const file of swiftFiles) {
    let inMultiline = false;
    read(file).split("\n").forEach((line, index) => {
      if (line.includes('\"\"\"')) {
        inMultiline = !inMultiline;
        return;
      }
      if (inMultiline) return;
      const quotes = line.split('"').length - 1 - (line.split('\\"').length - 1);
      assert.equal(quotes % 2, 0, `${file}:${index + 1} literal sin cerrar: ${line.trim()}`);
    });
  }
});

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
  const pkg = JSON.parse(read("package.json")) as { version: string };
  assert.match(pbx, new RegExp(`MARKETING_VERSION = ${pkg.version.replaceAll(".", "\\.")};`));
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
  const readme = read("README.es.md");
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
    groups: {
      layers: {
        "image-name-specializations": { appearance?: string; value: string }[];
        glass: boolean;
      }[];
    }[];
    "supported-platforms": { squares: string };
  };
  assert.equal(icon["supported-platforms"].squares, "shared");
  const layer = icon.groups[0].layers[0];
  assert.equal(layer.glass, true);
  for (const spec of layer["image-name-specializations"]) {
    assert.equal(exists(`ios/HSTQuest/AppIcon.icon/Assets/${spec.value}`), true);
    const ring = read(`ios/HSTQuest/AppIcon.icon/Assets/${spec.value}`);
    assert.match(ring, /viewBox="0 0 1024 1024"/);
    assert.doesNotMatch(ring, /<rect/);
  }
  // Sin appiconset clásico ni PNG ignorado: nada que generar al clonar.
  assert.equal(exists("ios/HSTQuest/Assets.xcassets/AppIcon.appiconset"), false);
  assert.doesNotMatch(read("ios/.gitignore"), /AppIcon-1024/);
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  assert.equal(pbx.match(/ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;/g)?.length, 2);
});

test("icono iOS claro predeterminado y oscuro con el diseño anterior", () => {
  // Stefano pidió que el icono siga el modo del sistema: la variante
  // clara es la predeterminada (entrada sin appearance, coherente con
  // el fondo ambiental claro de la app) y el diseño oscuro anterior
  // pasa a ser la especialización dark, ya no automatic. Sin fill ni
  // image-name planos: en Icon Composer la clave plana sombrea a las
  // especializaciones y la variante oscura no se aplicaría.
  const icon = JSON.parse(read("ios/HSTQuest/AppIcon.icon/icon.json")) as {
    fill?: unknown;
    "fill-specializations": {
      appearance?: string;
      value: { solid?: string; "linear-gradient"?: string[] } | string;
    }[];
    groups: {
      layers: {
        "image-name"?: string;
        "image-name-specializations": { appearance?: string; value: string }[];
      }[];
    }[];
  };
  assert.equal(icon.fill, undefined);
  assert.deepEqual(icon["fill-specializations"], [
    { value: { solid: "srgb:1.00000,1.00000,1.00000,1.00000" } },
    {
      appearance: "dark",
      value: { solid: "srgb:0.04314,0.05490,0.10196,1.00000" },
    },
    {
      appearance: "tinted",
      value: { solid: "srgb:0.00000,0.00000,0.00000,1.00000" },
    },
  ]);
  const layer = icon.groups[0].layers[0];
  assert.equal(layer["image-name"], undefined);
  assert.deepEqual(layer["image-name-specializations"], [
    { value: "ring-light.svg" },
    { appearance: "dark", value: "ring.svg" },
    { appearance: "tinted", value: "logo-mono.svg" },
  ]);
  // Logo claro con columnas azul noche para contrastar sobre el
  // fondo claro; el oscuro conserva las columnas crema. Chevrones
  // ámbar juntos en ambas, hasta el centro del fuste (x=312/712).
  const light = read("ios/HSTQuest/AppIcon.icon/Assets/ring-light.svg");
  assert.match(light, /#14182e/);
  assert.match(light, /#ffd23e/);
  assert.match(light, /#ff8a00/);
  const dark = read("ios/HSTQuest/AppIcon.icon/Assets/ring.svg");
  assert.match(dark, /#fff4e0/);
  assert.match(dark, /312,512 512,312 712,512/);
  const tinted = read("ios/HSTQuest/AppIcon.icon/Assets/logo-mono.svg");
  assert.match(tinted, /#bdbdbd/);
  assert.match(tinted, /#8a8a8a/);
  const script = read("scripts/generate-ios-assets.mjs");
  assert.match(script, /ring-light\.svg/);
  const readme = read("README.es.md");
  assert.match(readme, /variante clara es la\s*predeterminada/);
  assert.match(readme, /modo del sistema/);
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
  assert.match(read("README.es.md"), /Signing for/);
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
  assert.match(glass, /CachedRemoteImage\(url: url/);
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
  // La leyenda vive en el componente compartido ActivityRingsView.
  assert.match(read("ios/HSTQuest/Views/Glass.swift"), /sesiones del ciclo/);
  assert.match(mapa, /Racha de/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /SectionHead\(\s*title: String\(localized: "Medallas"/);
  assert.match(heroe, /MedalBadgeView\(medal: medal/);
  assert.match(heroe, /MedalDetailView\(medal: medal\)/);
  assert.match(heroe, /StatTile\(value:.*Sesiones/);
  assert.match(heroe, /Archivo fotográfico/);
  assert.match(heroe, /Primera · Sesión/);
  assert.match(heroe, /Peso corporal/);
  assert.match(heroe, /Registrar/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /Derrotar al jefe/);
  assert.match(mision, /\.disabled\(sessionLocked \|\| doneSets < totalSets\)/);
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
  for (const fn of ["createQuest", "startNextCycle", "softResetQuest", "hardResetQuest", "uploadProgressPhoto", "deleteProgressPhoto"]) {
    assert.match(appState, new RegExp(`func ${fn}`));
  }
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.match(mapa, /sessionDetail/);
  assert.match(read("ios/HSTQuest/Views/ProgressPhotoFlow.swift"), /Tomar foto de progreso/);
  assert.match(mapa, /Empezar el ciclo/);
  assert.match(mapa, /Terminar la regeneración antes/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /Jefe derrotado/);
  assert.match(mision, /ProgressPhotoCaptureView/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /PhotoViewerView/);
  assert.match(heroe, /Exportar historial CSV/);
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  assert.match(ajustes, /Soft reset al bloque 1/);
  assert.match(ajustes, /Hard reset a día 0/);
  assert.match(ajustes, /Ejercicio propio/);
  assert.match(ajustes, /Quitar ejercicio/);
  // Gráficos animados estilo Fitness: anillos y barras con spring.
  // El anillo anima cambios de fracción ya en pantalla, sin
  // animación de entrada desde vacío al aparecer.
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /\.animation\(AppMotion\.spring\(response: 0\.8, dampingFraction: 0\.85, reduceMotion: reduceMotion\), value: fraction\)/);
  assert.match(mapa, /chartAnimated/);
});

test("login iOS sin modo demo: el acceso demo se retiró (código muerto)", () => {
  const login = read("ios/HSTQuest/Views/LoginView.swift");
  assert.doesNotMatch(login, /demoEnabled|Entrar en modo demo/);
  assert.doesNotMatch(read("ios/HSTQuest/Services/APIClient.swift"), /api\/auth\/demo/);
  assert.doesNotMatch(read("ios/HSTQuest/Models/Models.swift"), /demoEnabled/);
});

test("componentes del sistema: Swift Charts, ProgressView y controles nativos", () => {
  // Auditoría 27 dic 2026: gráficos y barra de progreso eran dibujo a
  // mano; ahora son Swift Charts y ProgressView. El resto ya era
  // SwiftUI: TabView, NavigationStack, Picker segmentado, Toggle,
  // Slider, PhotosPicker, SignInWithAppleButton y Liquid Glass
  // (.glassEffect/.glass/.glassProminent). Los anillos de Actividad se
  // quedan como forma propia: Apple no publica un componente de
  // anillos reutilizable.
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.match(mapa, /import Charts/);
  assert.match(mapa, /BarMark\(/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /WeightChartView\(/);
  const weightChart = read("ios/HSTQuest/Views/WeightChartView.swift");
  assert.match(weightChart, /import Charts/);
  assert.match(weightChart, /LineMark\(/);
  assert.match(weightChart, /AreaMark\(/);
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /ProgressView\(value:/);
  assert.match(glass, /\.glassEffect\(/);
  assert.match(glass, /struct ActivityRing/);
  const content = read("ios/HSTQuest/ContentView.swift");
  assert.match(content, /TabView/);
  assert.match(read("ios/HSTQuest/Views/AjustesView.swift"), /Toggle\(/);
  assert.match(read("ios/HSTQuest/Views/AjustesView.swift"), /Slider\(value:/);
  assert.match(read("ios/HSTQuest/Views/LoginView.swift"), /SignInWithAppleButton/);
  // Sin WebView ni UIKit de interfaz: UIKit solo queda para UIImage
  // en la tubería de imágenes y el presentador del SDK de Google.
  for (const view of ["MapaView", "MisionView", "HeroeView", "AjustesView", "LoginView", "SetupView"]) {
    const src = read(`ios/HSTQuest/Views/${view}.swift`);
    assert.doesNotMatch(src, /WKWebView|UIViewRepresentable|UIViewControllerRepresentable/, view);
  }
});

test("optimización iOS: imágenes con caché, listas perezosas y guardado coalescido", () => {
  const remote = read("ios/HSTQuest/Views/RemoteImage.swift");
  assert.match(remote, /NSCache<NSString, UIImage>/);
  assert.match(remote, /kCGImageSourceThumbnailMaxPixelSize/);
  assert.match(remote, /totalCostLimit/);
  assert.match(remote, /inFlight/);
  for (const view of ["MapaView", "MisionView", "HeroeView"]) {
    const src = read(`ios/HSTQuest/Views/${view}.swift`);
    assert.doesNotMatch(src, /AsyncImage\(/, view);
    assert.doesNotMatch(src, /jpegData\(compressionQuality: 0\.9\)/, view);
  }
  // La reducción antes de subir vive en el flujo de foto compartido
  // y en la foto de perfil de Héroe.
  assert.match(read("ios/HSTQuest/Views/ProgressPhotoFlow.swift"), /ImagePipeline\.jpegData/);
  assert.match(read("ios/HSTQuest/Views/AvatarCropView.swift"), /ImagePipeline\.croppedAvatarJPEG/);
  for (const view of ["MapaView", "MisionView", "HeroeView", "AjustesView"]) {
    assert.match(read(`ios/HSTQuest/Views/${view}.swift`), /LazyVStack/, view);
  }
  assert.match(read("ios/HSTQuest/Views/HeroeView.swift"), /LazyHStack/);
  const app = read("ios/HSTQuest/AppState.swift");
  // Arranque en paralelo y un solo PUT tras marcar series seguidas.
  assert.match(app, /async let userTask = api\.me\(\)/);
  assert.match(app, /async let questTask = api\.state\(\)/);
  assert.match(app, /func scheduleSave\(silentOnFailure: Bool = false\)/);
  assert.match(app, /milliseconds\(600\)/);
  assert.match(app, /pendingSave\?\.cancel\(\)/);
  const api = read("ios/HSTQuest/Services/APIClient.swift");
  assert.match(api, /private static let encoder = JSONEncoder\(\)/);
  assert.match(api, /private static let decoder = JSONDecoder\(\)/);
});

test("apariencia Auto/Claro/Oscuro: Auto sigue el iPhone y la paleta clara es legible", () => {
  // Fallo real: HSTQuestApp forzaba .preferredColorScheme(.dark) y
  // pisaba la preferencia; además todo el texto era blanco fijo, así
  // que el modo claro era ilegible. Ahora el esquema lo decide solo
  // ContentView (Auto = nil = modo del iPhone) y el texto usa el
  // papel adaptativo hstPrimary.
  const app = read("ios/HSTQuest/HSTQuestApp.swift");
  assert.doesNotMatch(app, /\.preferredColorScheme\(\.dark\)/);
  const content = read("ios/HSTQuest/ContentView.swift");
  assert.match(content, /app\.effectiveTheme == "light" \? \.light/);
  assert.match(content, /app\.effectiveTheme == "dark" \? \.dark : nil/);
  const state = read("ios/HSTQuest/AppState.swift");
  assert.match(state, /var effectiveTheme: String/);
  assert.match(state, /func previewTheme\(_ theme: String\)/);
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  assert.match(ajustes, /app\.previewTheme\(newTheme\)/);
  assert.match(ajustes, /Auto sigue el modo claro u oscuro de tu iPhone/);
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /static var hstPrimary: Color/);
  assert.match(glass, /userInterfaceStyle == \.dark/);
  assert.match(glass, /@Environment\(\\\.colorScheme\)/);
  // Sin texto blanco fijo ni barras forzadas a oscuro en las vistas.
  for (const view of ["MapaView", "MisionView", "HeroeView", "AjustesView", "LoginView", "SetupView"]) {
    const src = read(`ios/HSTQuest/Views/${view}.swift`);
    assert.doesNotMatch(src, /toolbarColorScheme\(\.dark/, view);
    // Blanco solo sobre degradado de marca o rosa (medalla, corazón).
    assert.doesNotMatch(src.replace(/heart\.fill"\)\.foregroundStyle\(\.white\)/g, ""), /foregroundStyle\(\.white\)/, view);
    assert.doesNotMatch(src, /\.white\.opacity\(/, view);
  }
  const login = read("ios/HSTQuest/Views/LoginView.swift");
  assert.match(login, /signInWithAppleButtonStyle\(colorScheme == \.dark \? \.white : \.black\)/);
});

test("foto de progreso con preview antes de guardar y reintento sin perderla", () => {
  // Fallo real: la tercera foto de progreso falló y no salió ventana
  // de preview al terminar la sesión. La celebración subía la foto al
  // elegirla y se cerraba aunque la subida fallara, con el error
  // oculto tras la hoja. Ahora hay preview, guardar/omitir/elegir
  // otra, error dentro de la ventana y reintento con la misma foto.
  const flow = read("ios/HSTQuest/Views/ProgressPhotoFlow.swift");
  assert.match(flow, /Preview · Sesión/);
  assert.match(flow, /Guardar foto/);
  assert.match(flow, /Elegir otra/);
  assert.match(flow, /Omitir esta foto/);
  assert.match(flow, /Reintentar/);
  assert.match(flow, /Foto de progreso guardada/);
  assert.match(flow, /maxPixelSize: 1440/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /ProgressPhotoCaptureView\(/);
  assert.doesNotMatch(mision, /celebrationPhotoItem/);
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.match(mapa, /ProgressPhotoCaptureView\(/);
  assert.doesNotMatch(mapa, /detailPhotoItem/);
  const app = read("ios/HSTQuest/AppState.swift");
  assert.match(app, /func uploadProgressPhoto\(imageData: Data, session: HSTLogic\.Session\) async -> Bool/);
});

test("archivo fotográfico: todas las fotos, primera fija y resto en scroll", () => {
  // Fallo real: en Héroe solo se veían la primera y la última. El
  // ScrollView horizontal dentro del HStack no llevaba ancho y
  // tomaba el de su contenido, desbordando la tarjeta. Ahora el
  // carril tiene ancho explícito y la lista va ordenada por ciclo y
  // sesión, con todas las fotos tras la primera fija.
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /app\.sortedPhotos\.dropFirst\(\)/);
  assert.match(heroe, /Primera · Sesión/);
  assert.match(heroe, /Desliza para ver las/);
  assert.match(heroe, /\.frame\(maxWidth: \.infinity, alignment: \.leading\)\s*\.clipped\(\)/);
  const app = read("ios/HSTQuest/AppState.swift");
  assert.match(app, /var sortedPhotos: \[ProgressPhoto\]/);
  assert.match(app, /\(\$0\.cycle, \$0\.session\) < \(\$1\.cycle, \$1\.session\)/);
});

test("subidas de foto por debajo del límite del servidor, sin 413", () => {
  // Error real al cambiar la foto de perfil: 413 del servidor. No era
  // un despliegue de Vercel: la foto viajaba sin comprimir lo
  // suficiente (límites: 5 MB avatar, 8 MB progreso). La app ahora
  // reduce y comprime por pasos hasta caber, como la web.
  const remote = read("ios/HSTQuest/Views/RemoteImage.swift");
  assert.match(remote, /maxBytes: Int = 4_500_000/);
  assert.match(remote, /for scale in \[1\.0, 0\.75, 0\.5, 0\.35\]/);
  assert.match(remote, /for quality in \[0\.82, 0\.70, 0\.55, 0\.40\]/);
  assert.match(remote, /if jpeg\.count <= maxBytes \{ return jpeg \}/);
  assert.match(read("ios/HSTQuest/Views/RemoteImage.swift"), /let output: CGFloat = 512/);
  assert.match(read("ios/HSTQuest/Views/ProgressPhotoFlow.swift"), /maxBytes: 7_500_000/);
  const api = read("ios/HSTQuest/Services/APIClient.swift");
  assert.match(api, /status == 413/);
  assert.match(api, /La foto es demasiado grande para subirla/);
});

test("llaves balanceadas en todo el Swift: ningún miembro queda en ámbito local", () => {
  // Error real en Xcode: faltaba cerrar el `else` del archivo
  // fotográfico en HeroeView.progressPhotos y photoTile,
  // weightSection y el resto quedaron dentro del cuerpo de la
  // propiedad: «Attribute 'private' can only be used in a non-local
  // scope», «Cannot find 'photoViewer' in scope» y demás errores en
  // cascada. Sin Xcode en este entorno, el balance de llaves de cada
  // archivo Swift se verifica aquí, ignorando cadenas (con su
  // interpolación) y comentarios.
  const swiftFiles = readdirSync(new URL("../ios", import.meta.url), {
    recursive: true,
  })
    .map(String)
    .filter((path) => path.endsWith(".swift"));
  assert.ok(swiftFiles.length >= 18, swiftFiles.join(", "));
  for (const file of swiftFiles) {
    const source = read(`ios/${file}`);
    let depth = 0;
    let mode: "code" | "string" | "multiline" = "code";
    const interpolation: { parens: number; multiline: boolean }[] = [];
    for (let i = 0; i < source.length; i += 1) {
      const char = source[i];
      const next = source[i + 1] ?? "";
      if (mode === "code") {
        if (char === "/" && next === "/") {
          while (i < source.length && source[i] !== "\n") i += 1;
        } else if (char === "/" && next === "*") {
          let nested = 1;
          i += 2;
          while (i < source.length && nested > 0) {
            if (source.startsWith("/*", i)) { nested += 1; i += 2; }
            else if (source.startsWith("*/", i)) { nested -= 1; i += 2; }
            else i += 1;
          }
          i -= 1;
        } else if (source.startsWith('"""', i)) {
          mode = "multiline";
          i += 2;
        } else if (char === '"') {
          mode = "string";
        } else if (char === "(" && interpolation.length > 0) {
          interpolation[interpolation.length - 1].parens += 1;
        } else if (char === ")" && interpolation.length > 0) {
          const top = interpolation[interpolation.length - 1];
          top.parens -= 1;
          if (top.parens === 0) {
            interpolation.pop();
            mode = top.multiline ? "multiline" : "string";
          }
        } else if (char === "{") {
          depth += 1;
        } else if (char === "}") {
          depth -= 1;
          assert.ok(depth >= 0, `${file}: llave de cierre de más`);
        }
      } else {
        if (char === "\\" && next === "(") {
          interpolation.push({ parens: 1, multiline: mode === "multiline" });
          mode = "code";
          i += 1;
        } else if (char === "\\") {
          i += 1;
        } else if (mode === "multiline" && source.startsWith('"""', i)) {
          mode = "code";
          i += 2;
        } else if (mode === "string" && char === '"') {
          mode = "code";
        }
      }
    }
    assert.equal(depth, 0, `${file}: quedan ${depth} llaves sin cerrar`);
    assert.equal(mode, "code", `${file}: cadena sin cerrar`);
  }
  // Y el miembro que la cascada dejaba fuera de ámbito vuelve a ser
  // miembro del struct, tras progressPhotos ya cerrado.
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /\n    private func photoTile\(/);
  assert.match(heroe, /\n    private var weightSection/);
  assert.match(heroe, /\n    private func photoViewer\(start: Int\)/);
});

test("Misión y foto descompuestas: el type-checker no se ahoga", () => {
  // Fallo real en el Mac de Stefano (27 dic 2026): tras borrar
  // DerivedData y resetear paquetes, «Compiling MisionView.swift,
  // ProgressPhotoFlow.swift» fallaba con SwiftCompile nonzero exit y
  // avisos de diagnósticos .dia ausentes, sin línea de error. Los
  // símbolos referenciados existen (AppState, HSTLogic, Glass,
  // RemoteImage, HealthKit) y los patrones ya compilaban en Mapa,
  // Héroe y Ajustes; lo único nuevo era el tamaño de los cuerpos:
  // mission() y celebrationSheet() con ternarios anidados, .tint con
  // opcional y else-if-case en el mismo ViewBuilder, y el body de
  // tres ramas grandes del flujo de foto. Héroe ya había avisado
  // «unable to type-check this expression in reasonable time»: al
  // caer el frontend no se escribe el .dia y el error queda
  // enmascarado. Ahora cada pieza es una subvista pequeña y los
  // textos se calculan fuera del ViewBuilder con tipos explícitos.
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  for (const subview of [
    "struct MissionContentView", "struct ExerciseMissionCard",
    "struct SetToggleButton", "struct RegenMissionView",
    "struct CelebrationSheetView", "struct MissionCelebration",
  ]) {
    assert.match(mision, new RegExp(subview));
  }
  assert.doesNotMatch(mision, /\.tint\(done \? \.orange : nil\)/);
  assert.doesNotMatch(mision, /else if case \.failed/);
  assert.match(mision, /\.tint\(done \? Color\.orange : nil\)/);
  assert.match(mision, /private var completeTitle: String/);
  assert.match(mision, /private var detail: String/);
  const flow = read("ios/HSTQuest/Views/ProgressPhotoFlow.swift");
  for (const section of ["savedSection", "previewSection", "pickerSection", "handlePickerItem"]) {
    assert.match(flow, new RegExp(section));
  }
  assert.doesNotMatch(flow, /uploading \? "Guardando…" : errorMessage == nil/);
  assert.match(flow, /private var saveButtonTitle: String/);
  assert.match(flow, /let jpeg: Data\?/);
  // Procedimiento exacto para el Mac si el SwiftCompile genérico
  // vuelve: limpieza, DerivedData, paquetes y cómo ver el error.
  const readme = read("README.es.md");
  assert.match(readme, /Clean Build Folder/);
  assert.match(readme, /Reset Package Caches/);
  assert.match(readme, /Report Navigator/);
  assert.match(readme, /xcodebuild -project ios\/HSTQuest\.xcodeproj/);
});

test("apariencia local sin alerta de red y PhotosPicker sin captura aislada", () => {
  // Fallos reales en el iPhone de Stefano (27 dic 2026): al cambiar
  // de oscuro a claro el tema cambiaba, pero saltaba «Algo no salió:
  // Sin conexión con el servidor», porque previewTheme guardaba la
  // aventura entera con el guardado que avisa de errores. La
  // apariencia es una preferencia local: se persiste en
  // UserDefaults, manda sobre la copia de la cuenta y su copia al
  // servidor viaja en silencio. Y Xcode avisaba «Main actor-isolated
  // property 'user' can not be referenced from a Sendable closure»
  // en la etiqueta de PhotosPicker de Héroe, que referenciaba
  // app.user dentro de la clausura.
  const state = read("ios/HSTQuest/AppState.swift");
  assert.match(state, /UserDefaults\.standard\.string\(forKey: Self\.themeDefaultsKey\)/);
  assert.match(state, /UserDefaults\.standard\.set\(theme, forKey: Self\.themeDefaultsKey\)/);
  assert.match(state, /func previewTheme\(_ theme: String\) \{[^}]*persistLocalTheme\(theme\)/s);
  assert.match(state, /scheduleSave\(silentOnFailure: true\)/);
  assert.match(state, /func save\(silentOnFailure: Bool = false\)/);
  assert.match(state, /if currentReportsFailure \{\s*errorMessage = error\.localizedDescription/);
  // Un cambio que sí debe avisar (marcar series) conserva su aviso
  // aunque la apariencia se sume al mismo guardado coalescido.
  assert.match(state, /pendingSaveReportsFailure = pendingSaveReportsFailure \|\| !silentOnFailure/);
  assert.match(state, /applyLocalThemeToQuest\(\)/);
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  assert.match(ajustes, /theme = app\.effectiveTheme/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /let hasOwnPhoto = app\.user\?\.avatarUrl != nil/);
  assert.match(heroe, /let photoButtonTitle =/);
  assert.match(heroe, /Label\(photoButtonTitle, systemImage: "camera\.fill"\)/);
  // Causa raíz del «sin conexión» al marcar una serie como Hecha:
  // el guardado coalescido se cancelaba a sí mismo. scheduleSave
  // crea la tarea que tras 600 ms llama a save(), y save() cancela
  // pendingSave, que era esa misma tarea: URLSession abortaba el
  // PUT y el cliente lo traducía a error de red. Ruta, método,
  // cuerpo y cookie son los mismos que en la web (PUT /api/state),
  // por eso cargar y entrar funcionaban. La tarea deja de ser el
  // guardado pendiente antes de guardar, y el cliente solo dice
  // «sin conexión» ante un fallo de transporte, con su código;
  // una cancelación no alerta y una respuesta ilegible se dice
  // como tal, con su estado.
  assert.match(state, /pendingSave = nil\s*\n\s*await save\(silentOnFailure: !reportsFailure\)/);
  assert.match(state, /catch is CancellationError/);
  const api = read("ios/HSTQuest/Services/APIClient.swift");
  assert.match(api, /request\("api\/state", method: "PUT", body: state\)/);
  assert.match(api, /error\.code == \.cancelled/);
  assert.match(api, /throw CancellationError\(\)/);
  assert.match(api, /Sin conexión con el servidor \(código \\\(error\.code\.rawValue\)\)/);
  assert.match(api, /case invalidResponse\(String\)/);
  assert.match(api, /El servidor respondió \(\\\(status\)\), pero su respuesta no se pudo leer/);
  assert.equal(api.match(/Sin conexión con el servidor/g)?.length, 1);
  const pickerLabel = heroe.slice(
    heroe.indexOf("PhotosPicker(selection: $photoItem"),
    heroe.indexOf(".buttonStyle(.glassProminent)", heroe.indexOf("PhotosPicker(selection: $photoItem"))
  );
  assert.doesNotMatch(pickerLabel, /app\.user/);
  assert.doesNotMatch(pickerLabel, /uploadingPhoto \?/);
});

test("marcado fiable: la confirmación vieja no desmarca y la espera vive en el botón", () => {
  // Fallo real en el iPhone de Stefano (27 dic 2026): al tocar
  // «Hecha», a veces la serie se deseleccionaba sola hasta
  // estabilizarse. Era la confirmación del servidor: save()
  // aplicaba la respuesta del PUT sobre el estado local, así que
  // un toque hecho mientras ese PUT viajaba quedaba pisado por la
  // respuesta vieja. Además podían viajar varios PUT a la vez y
  // llegar al servidor fuera de orden. Ahora cada cambio local
  // sube una revisión, un solo PUT viaja en vuelo (los demás se
  // encolan) y la respuesta solo se aplica si nadie tocó nada
  // desde que salió la petición; con cambios más nuevos se
  // descarta y manda lo local. La espera se ve en el propio botón
  // de la serie —ProgressView del sistema y «Guardando…» sobre
  // Liquid Glass— y al confirmarse se queda Hecha; un indicador
  // «Guardando…» discreto cubre el resto de guardados sin
  // bloquear toques.
  const state = read("ios/HSTQuest/AppState.swift");
  assert.match(state, /private var localRevision = 0/);
  assert.match(state, /private func markLocalChange\(\) \{\s*localRevision \+= 1/);
  assert.match(state, /let revisionAtStart = localRevision/);
  assert.match(state, /if localRevision == revisionAtStart \{\s*\/\/ Nadie tocó nada durante el vuelo/);
  assert.doesNotMatch(state, /self\.quest = try await api\.saveState/);
  assert.match(state, /private var saveInFlight = false/);
  assert.match(state, /if saveInFlight \{\s*\/\/ Ya hay un PUT viajando/);
  assert.match(state, /saveQueued = true/);
  assert.match(state, /while true \{\s*guard let snapshot = quest else \{ break \}/);
  // La serie tocada queda marcada al instante y su espera se
  // cierra con la confirmación que la llevaba, no antes.
  assert.match(state, /var pendingSetKeys: Set<String> = \[\]/);
  assert.match(state, /pendingSetRevisions\[pendingKey\] = localRevision/);
  assert.match(state, /func isSetPending\(session: Int, exerciseId: String, setIndex: Int\) -> Bool/);
  assert.match(state, /settlePendingSets\(upTo: revisionAtStart\)/);
  assert.match(state, /var isSaving = false/);
  assert.match(state, /isSaving = pendingSave != nil/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /pending: app\.isSetPending\(/);
  assert.match(mision, /struct SetToggleButton: View \{[\s\S]*?var done: Bool\s*var locked: Bool = false\s*var pending: Bool/);
  // Hecha secuencial con descanso: restantes bloqueadas hasta
  // terminar o cancelar la cuenta; luego solo la siguiente.
  assert.match(mision, /restBlocking: restExerciseId == exercise\.id/);
  // Reset por ejercicio al estado 0: botón solo con series
  // hechas, cronómetro fuera y secuencial desde Serie 1.
  assert.match(mision, /if checks\.contains\(true\)/);
  assert.match(mision, /app\.resetExercise\(/);
  assert.match(mision, /onReset:/);
  assert.match(state, /func resetExercise\(session: Int, exerciseId: String, sets: Int\)/);
  assert.match(mision, /private func isLocked\(_ index: Int\) -> Bool/);
  assert.match(mision, /\.disabled\(locked\)/);
  // Deshacer secuencial inverso (3→2→1) en botón y AppState:
  // una Hecha con posterior marcada queda bloqueada, y deshacer
  // la última detiene el descanso sin cambiar el cronómetro.
  assert.match(mision, /onSetUndone:/);
  assert.match(state, /HSTLogic\.canToggleSet\(checks: checks, sets: sets, setIndex: setIndex\)/);
  const swiftLogic = read("ios/HSTQuest/Models/HSTLogic.swift");
  assert.match(swiftLogic, /static func canToggleSet\(checks: \[Bool\], sets: Int, setIndex: Int\) -> Bool/);
  assert.match(mision, /if pending \{ return String\(localized: "Guardando…"/);
  assert.match(mision, /ProgressView\(\)\s*\.controlSize\(\.small\)/);
  assert.doesNotMatch(mision, /symbolEffect\(\.bounce/);
  assert.match(mision, /\.buttonStyle\(\.glass\)/);
  const content = read("ios/HSTQuest/ContentView.swift");
  assert.match(content, /if app\.isSaving \{\s*SavingPill\(\)/);
  assert.match(content, /\.allowsHitTesting\(false\)/);
  const readme = read("README.es.md");
  assert.match(readme, /Marcado fiable: tocar «Hecha» marca la serie al instante/);
  assert.match(readme, /un solo PUT viaja\s*en vuelo/);
  assert.match(readme, /457 tests/);
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /struct SavingPill: View/);
  assert.match(glass, /Text\("Guardando…"\)/);
  assert.match(glass, /\.glassEffect\(\.regular, in: \.capsule\)/);
});

test("encuadre de foto de perfil en iOS como en la web", () => {
  // Pendiente exacto de la paridad que Stefano pidió cerrar: en la
  // web, al subir la foto de perfil abre el diálogo «Encuadra tu
  // foto» con recorte cuadrado, arrastre y zoom; en iOS se subía
  // directa. Ahora elegir la foto presenta la hoja nativa con el
  // mismo título y texto, arrastre, pinza y slider de zoom 1–3, y
  // solo se sube el recorte renderizado a 512×512, nunca el
  // original. Si la subida falla, el error se queda dentro del
  // diálogo y el encuadre se conserva.
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /\.sheet\(item: \$cropImage\) \{ crop in\s*AvatarCropView\(image: crop\.image\)/);
  assert.match(heroe, /cropImage = AvatarCropImage\(image: image\)/);
  assert.doesNotMatch(heroe, /await app\.uploadAvatar/);
  const crop = read("ios/HSTQuest/Views/AvatarCropView.swift");
  assert.match(crop, /navigationTitle\("Encuadra tu foto"\)/);
  assert.match(crop, /Arrastra para mover y acerca con el zoom\. Se guarda en cuadrado, optimizada\./);
  assert.match(crop, /DragGesture\(\)/);
  assert.match(crop, /MagnifyGesture\(\)/);
  assert.match(crop, /Slider\(value: \$zoom, in: 1\.\.\.3\)/);
  assert.match(crop, /Text\(busy \? "Subiendo…" : "Usar esta foto"\)/);
  assert.match(crop, /Text\("Cancelar"\)/);
  assert.match(crop, /\.buttonStyle\(\.glassProminent\)/);
  assert.match(crop, /if await app\.uploadAvatar\(imageData: jpeg\) \{\s*dismiss\(\)/);
  const pipeline = read("ios/HSTQuest/Views/RemoteImage.swift");
  assert.match(pipeline, /static func cropRect\(/);
  assert.match(pipeline, /let size = min\(imageWidth, imageHeight\) \/ z/);
  assert.match(pipeline, /static func croppedAvatarJPEG\(/);
  assert.match(pipeline, /let output: CGFloat = 512/);
  const state = read("ios/HSTQuest/AppState.swift");
  assert.match(state, /func uploadAvatar\(imageData: Data\) async -> Bool/);
  const readme = read("README.es.md");
  assert.match(readme, /diálogo \*\*«Encuadra tu foto»\*\*/);
  assert.match(readme, /recorte cuadrado con arrastre para mover, pinza y slider/);
});

test("asa de arrastre del sistema en todas las hojas iOS", () => {
  // Stefano: en la ventana emergente de detalle de sesión faltaba
  // el diseño recomendado de SwiftUI, la rayita arriba, para saber
  // que se puede arrastrar con el dedo hacia abajo para cerrar.
  // Todas las hojas que se cierran arrastrando llevan el asa del
  // sistema con sus detents; el visor de fotos es a pantalla
  // completa con su botón de cerrar y no es una hoja.
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.match(mapa, /\.sheet\(item: \$selectedSession\)/);
  assert.match(
    mapa,
    /\.presentationDetents\(\[\.medium, \.large\], selection: \$sessionDetent\)\s*\.presentationDragIndicator\(\.visible\)/,
  );
  // Abre en grande, como antes, y puede bajarse al medio.
  assert.match(mapa, /@State private var sessionDetent: PresentationDetent = \.large/);
  assert.match(mapa, /sessionDetent = \.large\s*selectedSession = session/);
  // Espacios como en el ejemplo que Stefano confirmó: rayita
  // arriba, aire generoso antes del eyebrow y del título y
  // márgenes laterales amplios, sin texto explicativo en la hoja.
  assert.match(mapa, /\.pageMargin\(\)\s*\.padding\(\.top, 24\)\s*\.padding\(\.bottom, 24\)/);
  assert.match(mapa, /Eyebrow\(text: String\(localized: "Bloque[^\n]*\n\s*\.padding\(\.top, 4\)/);
  assert.match(mapa, /\.font\(\.largeTitle\.weight\(\.black\)\)\.foregroundStyle\(Color\.hstPrimary\)\s*\.padding\(\.top, 6\)/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /\.sheet\(item: \$celebration\)/);
  assert.match(
    mision,
    /\.presentationDetents\(\[\.medium, \.large\]\)\s*\.presentationDragIndicator\(\.visible\)/,
  );
  const crop = read("ios/HSTQuest/Views/AvatarCropView.swift");
  assert.match(
    crop,
    /\.presentationDetents\(\[\.large\]\)\s*\.presentationDragIndicator\(\.visible\)/,
  );
  // Ninguna hoja sin asa: cuatro hojas, cuatro asas (la cuarta es
  // la medalla en grande, en MedalViews).
  const views = ["MapaView", "MisionView", "HeroeView", "AvatarCropView", "MedalViews"]
    .map((name) => read(`ios/HSTQuest/Views/${name}.swift`))
    .join("\n");
  assert.equal(views.match(/\.sheet\(/g)?.length, 4);
  assert.equal(
    views.match(/\.presentationDragIndicator\(\.visible\)/g)?.length,
    4,
  );
  const readme = read("README.es.md");
  assert.match(readme, /\*\*asa de arrastre del sistema\*\*/);
  assert.match(readme, /detalle de sesión\s*en Mapa \(detents medio y grande, abre en grande, con aire generoso/);
});

test("anillos de Actividad en tiempo real por serie, en iOS y en la web", () => {
  // Stefano: el círculo de Actividad solo actualizaba al terminar
  // la sesión; cada «Hecha» en Misión debe moverlo al instante.
  // La fracción de la sesión en curso se calcula en la lógica pura
  // de ambas plataformas (activityProgressOf / activityProgress),
  // sin otorgar XP ni tocar el guardado fiable, y los anillos se
  // ven también en Misión, junto a las series que se marcan.
  const logic = read("src/lib/hst.ts");
  assert.match(logic, /export function activityProgressOf\(/);
  assert.match(logic, /currentFraction/);
  const widget = read("src/components/ActivityWidget.tsx");
  assert.match(widget, /export function ActivityRings\(/);
  assert.match(widget, /pct=\{activity\.cycleFraction\}/);
  assert.match(widget, /pct=\{activity\.weekFraction\}/);
  assert.match(widget, /pct=\{activity\.levelFraction\}/);
  const misionWeb = read("src/pages/MisionPage.tsx");
  assert.match(misionWeb, /<ActivityRings state=\{state\} compact \/>/);
  const swiftLogic = read("ios/HSTQuest/Models/HSTLogic.swift");
  assert.match(swiftLogic, /static func activityProgress\(quest: QuestState/);
  assert.match(swiftLogic, /currentFraction/);
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /struct ActivityRingsView: View/);
  assert.match(glass, /fraction: activity\.cycleFraction/);
  assert.match(glass, /fraction: activity\.weekFraction/);
  assert.match(glass, /fraction: activity\.levelFraction/);
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.match(mapa, /ActivityRingsView\(quest: quest\)/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /ActivityRingsView\(quest: quest, compact: true\)/);
  const swiftTests = read("ios/HSTQuestTests/HSTLogicTests.swift");
  assert.match(swiftTests, /anillosDeActividadPorSerieSinCompletar/);
  const readme = read("README.es.md");
  assert.match(readme, /cada serie marcada\s*mueve los anillos al instante/);
  // Stefano: al crear un ejercicio en Boost le crecía el círculo
  // verde de XP. La fracción no subía; el anillo se montaba vacío
  // y animaba hasta su valor al aterrizar en Mapa tras guardar en
  // Ajustes. Los anillos nacen en su fracción real, sin animación
  // de entrada desde 0, en web e iOS; solo animan cambios ya en
  // pantalla (cada «Hecha»).
  assert.doesNotMatch(widget, /strokeDashoffset=\{animate/);
  assert.match(widget, /strokeDashoffset=\{c \* \(1 - clamped\)\}/);
  assert.doesNotMatch(glass, /animated \? min\(1, max\(0, fraction\)\) : 0/);
  assert.match(glass, /\.trim\(from: 0, to: fraction\.isFinite \? min\(1, max\(0, fraction\)\) : 0\)/);
});

test("soft reset y hard reset en Ajustes, en iOS y en la web", () => {
  // Stefano: reinicio prístino al bloque 1 sin perder los ejercicios
  // guardados (soft reset) y borrado total a día 0 (hard reset).
  // Misma lógica y mismas confirmaciones en ambas plataformas: qué
  // se conserva y qué se pierde, sin letra pequeña.
  const logic = read("src/lib/hst.ts");
  assert.match(logic, /export function softResetState</);
  assert.match(logic, /profile: \{ \.\.\.state\.profile, cycle: 1, cycleStartDate: localDateKey\(now\) \}/);
  assert.match(logic, /progress: \{ current: 0, completed: \{\}, checks: \{\} \}/);
  const swiftLogic = read("ios/HSTQuest/Models/HSTLogic.swift");
  assert.match(swiftLogic, /static func softReset\(quest: QuestState/);
  assert.match(swiftLogic, /next\.profile\.cycle = 1/);
  const web = read("src/pages/AjustesPage.tsx") + read("src/i18n/locales/es/app.ts");
  for (const text of [
    "Soft reset · volver al bloque 1",
    "Hard reset · día 0",
    "Soft reset al bloque 1",
    "Hard reset a día 0",
    "¿Soft reset al bloque 1? Se conservan tu héroe, la configuración, tus ejercicios y máximos",
    "¿Hard reset a día 0? Se borra todo: ejercicios, máximos, configuración",
    "root.softResetQuest()",
    "root.hardResetQuest()",
  ]) {
    assert.match(web, new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  for (const text of [
    "Soft reset · volver al bloque 1",
    "Hard reset · día 0",
    "¿Soft reset al bloque 1? Se conservan tu héroe, la configuración, tus ejercicios y máximos",
    "¿Hard reset a día 0? Se borra todo: ejercicios, máximos, configuración",
    "await app.softResetQuest()",
    "await app.hardResetQuest()",
  ]) {
    assert.match(ajustes, new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const state = read("ios/HSTQuest/AppState.swift");
  assert.match(state, /func softResetQuest\(\) async -> Bool/);
  assert.match(state, /func hardResetQuest\(\) async -> Bool/);
  assert.match(state, /HSTLogic\.softReset\(quest: current\)/);
  // Ningún guardado tardío resucita el progreso borrado.
  assert.match(state, /while saveInFlight \{/);
  assert.match(state, /guard !isResetting else \{/);
  const questStore = read("src/stores/QuestStore.ts");
  assert.match(questStore, /async softReset\(/);
  assert.match(questStore, /async hardReset\(/);
  assert.match(questStore, /await this\.savePromise;/);
  const swiftTests = read("ios/HSTQuestTests/HSTLogicTests.swift");
  assert.match(swiftTests, /softResetVuelvePristinoAlBloque1ConservandoMaximos/);
  const readme = read("README.es.md");
  assert.match(readme, /\*\*Soft reset\*\*/);
  assert.match(readme, /\*\*Hard reset\*\*/);
});

test("medallas 3D rotables con reverso gris grabado y fecha, en iOS y en la web", () => {
  // Stefano aprobó las doce medallas de esmalte y metal estilo
  // Fitness y precisó: al dar vuelta, reverso gris metálico con
  // las letras grabadas y la fecha en que se consiguió.
  const logic = read("src/lib/hst.ts");
  for (const name of [
    "Primera misión", "Cazajefes", "Escalera perfecta", "En racha",
    "Ciclo completo", "Renacido", "Semana perfecta",
    "Negativas superadas", "Tonelaje", "Archivo vivo", "Nivel 10",
    "Veterano",
  ]) {
    assert.match(logic, new RegExp(name));
    assert.match(read("ios/HSTQuest/Models/HSTLogic.swift"), new RegExp(name));
  }
  // Registro con fecha; sin fecha si ya estaba ganada (no se inventa).
  assert.match(logic, /recordMedals/);
  assert.match(read("server/dtos.ts"), /medals: z/);
  assert.match(read("server/dtos.ts"), /tonnageKg/);
  const medalViews = read("ios/HSTQuest/Views/MedalViews.swift");
  assert.match(medalViews, /rotation3DEffect/);
  assert.match(medalViews, /DragGesture\(\)/);
  assert.match(medalViews, /HST QUEST/);
  assert.match(medalViews, /Fecha no registrada/);
  assert.match(medalViews, /presentationDragIndicator\(\.visible\)/);
  // Canto liso de grosor fino («la mitad de ancha»), brillo que se
  // mueve con el giro y reverso con la forma de cada medalla.
  assert.match(medalViews, /halfThickness: CGFloat = 6/);
  assert.match(medalViews, /edgeLayer/);
  assert.match(medalViews, /glossShift/);
  assert.match(medalViews, /canto liso/i);
  assert.doesNotMatch(medalViews, /dash:/);
  const web = read("src/components/Medals.tsx") + read("src/i18n/locales/es/app.ts");
  assert.match(web, /medal-back/);
  assert.match(web, /MEDAL_HALF_THICKNESS = 6/);
  assert.match(web, /medal-edge/);
  assert.match(web, /Fecha no registrada/);
  assert.match(web, /onPointerMove/);
  // La ventana en grande cabe entera en el móvil y es bellissima:
  // en la web va en portal sobre <body> (dentro de la página el
  // contenedor animado anclaba el fixed a la página y la medalla
  // quedaba tapada por la barra de pestañas, con el cierre fuera);
  // en iOS el tamaño sale de la pantalla útil, con halo del esmalte.
  assert.match(web, /createPortal\(/);
  assert.match(web, /document\.body/);
  assert.match(medalViews, /GeometryReader/);
  assert.match(medalViews, /medalSize = min\(248, geo\.size\.width - 72, geo\.size\.height \* 0\.40\)/);
  assert.match(medalViews, /MEDALLA CONSEGUIDA/);
  const state = read("ios/HSTQuest/AppState.swift");
  assert.match(state, /stampMedals\(in: &quest\)/);
  assert.match(state, /backfillMedals\(\)/);
  // Xcode de Stefano: «Initializer for conditional binding must
  // have Optional type, not QuestState» en uploadProgressPhoto.
  // El guard inicial ya desempaqueta `quest`; sellar la medalla
  // relee el estado actual en vez de desempaquetar otra vez.
  const upload = state.slice(state.indexOf("func uploadProgressPhoto"));
  assert.match(upload, /if var current = self\.quest/);
  assert.doesNotMatch(upload.slice(0, upload.indexOf("func deleteProgressPhoto")), /if var quest \{/);
  const readme = read("README.es.md");
  assert.match(readme, /\*\*Medallas 3D\*\*/);
  assert.match(readme, /canto liso/i);
});

test("MapaView: sin asignaciones sueltas dentro del ViewBuilder (error «()» de Xcode)", () => {
  // Xcode de Stefano (28 dic 2026): «Type '()' cannot conform to
  // 'View'» en chartView, línea del weekdayFormatter. Dentro de un
  // @ViewBuilder una asignación suelta se interpreta como vista de
  // tipo (); el formateador se configura en una función auxiliar.
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  const chart = mapa.slice(
    mapa.indexOf("func chartView"),
    mapa.indexOf("func weekdayLetters"),
  );
  assert.doesNotMatch(chart, /DateFormatter\(\)/);
  assert.doesNotMatch(chart, /^\s+\w+\.\w+ = [^=]/m);
  assert.match(chart, /let letters = weekdayLetters\(\)/);
  assert.match(mapa, /private func weekdayLetters\(\) -> \[String\]/);
  assert.match(mapa, /formatter\.locale = \.app/);
  assert.match(mapa, /veryShortWeekdaySymbols/);
});

test("chips de series iOS: fuente menor y «Serie N» en una línea", () => {
  // Captura de Stefano (1 ene 2027): «Serie 1» entraba en una
  // línea pero «Serie 2» y «Serie 3» partían en dos y los chips
  // se hacían más altos que el primero. La fuente del chip baja
  // de .subheadline a .footnote y el título queda fijado a una
  // línea con escala mínima, para que los tres chips midan lo
  // mismo también en EN («Set 1») y con Dynamic Type grande.
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  const chip = mision.slice(
    mision.indexOf("struct SetToggleButton"),
    mision.indexOf("struct RegenMissionView"),
  );
  assert.match(chip, /\.font\(\.footnote\.weight\(\.bold\)\)/);
  assert.doesNotMatch(chip, /\.font\(\.subheadline/);
  assert.match(chip, /Text\(title\)[\s\S]*?\.lineLimit\(1\)/);
  assert.match(chip, /\.minimumScaleFactor\(0\.8\)/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("leyendas de Actividad iOS: valor y etiqueta en una línea", () => {
  // Capturas de Stefano (1 ene 2027) en Mapa y Misión: cada
  // leyenda de los anillos iba en dos líneas («1/24» encima de
  // «sesiones del ciclo», «1/3» / «esta semana», «Nv 1» /
  // «100/300 XP»). Valor y etiqueta van ahora en la misma línea
  // en el componente compartido ActivityRingsView, con la fuente
  // del valor un paso menor y ambas partes fijadas a una línea
  // con escala mínima, para que entre también la variante
  // «en curso» y el texto en EN.
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  const rings = glass.slice(
    glass.indexOf("struct ActivityRingsView"),
    glass.indexOf("struct SavingPill"),
  );
  assert.match(rings, /HStack\(alignment: \.firstTextBaseline, spacing: 5\)/);
  assert.doesNotMatch(rings, /VStack\(alignment: \.leading, spacing: 0\)/);
  assert.match(
    rings,
    /\.font\(compact \? \.headline\.weight\(\.black\) : \.subheadline\.weight\(\.black\)\)/,
  );
  assert.equal((rings.match(/\.lineLimit\(1\)/g) ?? []).length, 2);
  assert.match(rings, /\.minimumScaleFactor\(0\.6\)/); assert.match(rings, /\.minimumScaleFactor\(0\.55\)/);
  // Las dos pantallas usan el mismo componente: Mapa grande y
  // Misión compacto, así que el arreglo vale para ambas.
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.match(mapa, /ActivityRingsView\(quest: quest\)/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /ActivityRingsView\(quest: quest, compact: true\)/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("Actividad compacta iOS: leyendas a la izquierda, texto mayor", () => {
  // Capturas de Stefano (1 ene 2027) en Misión: primero media
  // caja vacía a la derecha; al empujar las leyendas al borde
  // derecho quedó un hueco raro entre círculo y texto. Las
  // tres leyendas van juntas a la izquierda, pegadas a los
  // anillos como en Mapa (misma separación 20, Spacer al
  // final), con anillos grandes (120/90/60, trazo 12) y el
  // texto un paso mayor (valor .headline, etiqueta
  // .subheadline) en una sola línea. La grande no cambia.
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  const rings = glass.slice(
    glass.indexOf("struct ActivityRingsView"),
    glass.indexOf("struct SavingPill"),
  );
  assert.match(rings, /compact \? 120 : 132/);
  assert.match(rings, /compact \? 90 : 96/);
  assert.match(rings, /compact \? 12 : 13/);
  assert.doesNotMatch(rings, /compact \? 96/);
  assert.match(rings, /HStack\(spacing: 20\)/);
  assert.doesNotMatch(rings, /Spacer\(minLength: 12\)/);
  assert.match(rings, /spacing: compact \? 16 : 14/);
  assert.match(
    rings,
    /\.font\(compact \? \.headline\.weight\(\.black\) : \.subheadline\.weight\(\.black\)\)/,
  );
  assert.match(rings, /\.font\(compact \? \.subheadline : \.caption\)/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("iOS EN: subtítulo de sesión y claves sin traducir", () => {
  // Captura de Stefano (1 ene 2027): en inglés, bajo «Session 2»
  // el subtítulo seguía en español. Causa: HSTLogic.fmt devuelve
  // String, así que la clave en tiempo de ejecución lleva %@ para
  // el porcentaje, pero el catálogo tenía %lld y nunca casaba.
  const catalog = read("ios/HSTQuest/Localizable.xcstrings");
  assert.match(
    catalog,
    /"%lld repeticiones por serie · escalera al %@%% de tu %lldRM"/,
  );
  assert.match(
    catalog,
    /"%lld reps per set · ladder at %@%% of your %lldRM"/,
  );
  assert.doesNotMatch(catalog, /escalera al %lld%%/);
  assert.match(catalog, /"%@ · %lld reps · ladder at %@%%%@"/);
  assert.match(catalog, /"Session %lld of 6, %@%%%@%@"/);
  // Barrido: textos visibles que faltaban en el catálogo.
  for (const en of [
    '"Mode"',
    '"Scan the QR code to load my routine"',
    '"Share link"',
    '"Drag exercise to reorder"',
  ]) {
    assert.ok(catalog.includes(en), `falta ${en} en el catálogo`);
  }
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("email de la cuenta iOS: fuente fija menor, sin cortarse", () => {
  // Captura de Stefano (1 ene 2027): el email de la tarjeta de
  // cuenta partía en dos líneas con guion junto al botón Salir.
  // Fuente fija menor (.subheadline -> .caption, sin
  // minimumScaleFactor variable) para que entre en una línea;
  // si un email es aún más largo, puede partir en dos.
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  const card = ajustes.slice(
    ajustes.indexOf("private var accountCard"),
    ajustes.indexOf("private var accountDetail"),
  );
  assert.match(card, /Text\(accountDetail\)[\s\S]*?\.font\(\.caption\)/);
  assert.doesNotMatch(card, /Text\(accountDetail\)[\s\S]*?\.font\(\.subheadline\)/);
  assert.doesNotMatch(card, /minimumScaleFactor/);
  assert.match(card, /\.lineLimit\(2\)/);
  // Nombre y botón Salir intactos.
  assert.match(card, /\.font\(\.headline\.weight\(\.bold\)\)/);
  assert.match(card, /Text\("Salir"\)\.font\(\.subheadline\.weight\(\.bold\)\)/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("asa de tres rayas iOS centrada en su franja", () => {
  // Captura de Stefano (1 ene 2027) en Misión: las tres rayas
  // no tenían el mismo aire a izquierda y derecha. La franja
  // medía 48 y el padding de GlassCard (20) dejaba 12 del
  // divisor a las rayas y 32 de las rayas al borde derecho.
  // Ahora la franja mide 68 hasta el borde (48 de layout + 20
  // recuperados con padding negativo) y las rayas de 24 quedan
  // centradas: 22 a cada lado. Área táctil 44x44 (HIG) y gesto de
  // arrastre intactos.
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  const handle = mision.slice(
    mision.indexOf("private var dragHandle"),
    mision.indexOf("private var header"),
  );
  assert.match(handle, /\.frame\(width: 24, height: 5\)/);
  assert.match(handle, /\.frame\(width: 44, height: 44\)/);
  assert.match(handle, /\.frame\(width: 68\)/);
  assert.doesNotMatch(handle, /\.padding\(\.trailing, -20\)/);
  assert.doesNotMatch(handle, /\.frame\(width: 48\)/);
  assert.match(handle, /\.overlay\(alignment: \.leading\) \{ Divider\(\) \}/);
  assert.match(
    handle,
    /DragGesture\(minimumDistance: 8, coordinateSpace: \.named\("misionExercises"\)\)/,
  );
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("margen lateral único iOS alineado con el título", () => {
  // Stefano (1 ene 2027): toda la app alineada con donde
  // empieza el título de la página a la izquierda («Mapa»),
  // y ese mismo espacio como margen derecho. Margen del
  // sistema con .scenePadding(.horizontal) en las cuatro
  // pestañas, setup, login y hojas; el detalle de sesión y
  // la celebración iban a 24 y quedan unificados. El
  // padding interno de GlassCard (20) no es margen de
  // página y no se toca (el asa de Misión depende de él).
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /struct PageMargin: ViewModifier/);
  assert.doesNotMatch(glass, /^\s*\.scenePadding/m);
  for (const file of [
    "MapaView", "MisionView", "HeroeView", "AjustesView",
    "SetupView", "LoginView", "AvatarCropView", "MedalViews",
  ]) {
    const src = read(`ios/HSTQuest/Views/${file}.swift`);
    assert.match(src, /\.pageMargin\(\)/, file);
    assert.doesNotMatch(src, /scenePadding/, file);
    assert.doesNotMatch(src, /\.padding\(\.horizontal, 24\)/, file);
  }
  // Detalle de sesión y celebración también con el margen.
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.equal(mapa.match(/\.pageMargin\(\)/g)?.length, 2);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.equal(mision.match(/\.pageMargin\(\)/g)?.length, 2);
  assert.doesNotMatch(mision, /\.padding\(\.trailing, -20\)/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("título nativo iOS fijo al scroll, contenido a su margen", () => {
  // Stefano (1 ene 2027): «Vuelve al título nativo y
  // alinea a su margen» y «Sigue lo que manda Apple Design
  // con Swift UI». El título propio alineaba a 20 pero se
  // perdía el grande nativo que colapsa y queda fijo al
  // hacer scroll. Manda el patrón de Apple: navigationTitle
  // nativo en las cuatro pestañas, sin PageTitle ni barra
  // oculta, y el contenido al margen del sistema con
  // scenePadding (16 compacto, 20 en Pro Max), sin
  // números fijos propios.
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.doesNotMatch(glass, /struct PageTitle/);
  for (const [file, title] of [
    ["MapaView", "Mapa"],
    ["MisionView", "Misión"],
    ["HeroeView", "Héroe"],
    ["AjustesView", "Ajustes"],
  ] as const) {
    const src = read(`ios/HSTQuest/Views/${file}.swift`);
    assert.match(src, new RegExp(`\\.navigationTitle\\("${title}"\\)`), file);
    assert.doesNotMatch(src, /PageTitle/, file);
    assert.doesNotMatch(src, /\.toolbar\(\.hidden, for: \.navigationBar\)/, file);
  }
});

test("Dynamic Type iOS: sin fuentes de tamaño fijo", () => {
  // Stefano (1 ene 2027): «el tamaño de letra debe
  // responder a la modificación de letra del móvil del
  // usuario». Apple HIG/App Review: estilos semánticos o
  // @ScaledMetric; nada de .system(size: <número>). Solo
  // quedan tamaños proporcionales al gráfico (iniciales del
  // avatar y número de la medalla), que escalan con su
  // componente y no son texto de lectura.
  for (const file of [
    "Glass", "MapaView", "MisionView", "HeroeView",
    "AjustesView", "SetupView", "LoginView", "MedalViews",
    "AvatarCropView", "ProgressPhotoFlow", "ShareRoutineView",
  ]) {
    const src = read(`ios/HSTQuest/Views/${file}.swift`);
    assert.doesNotMatch(src, /\.font\(\.system\(size: \d/, file);
    assert.doesNotMatch(src, /dynamicTypeSize\(\.large\)/, file);
  }
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /@ScaledMetric\(relativeTo: \.largeTitle\) private var displaySize: CGFloat = 44/);
  assert.match(mision, /\.font\(\.largeTitle\.weight\(\.black\)\)/);
  assert.match(mision, /minHeight: 30/); // cristal añade padding: táctil total ≥44
  const medal = read("ios/HSTQuest/Views/MedalViews.swift");
  assert.match(medal, /\.font\(\.title\.weight\(\.black\)\)/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("accesibilidad iOS: controles con nombre VoiceOver", () => {
  // Auditoría contra documentación SwiftUI/HIG (1 ene 2027,
  // Stefano: «revisa lo que tenéis a ver si está correcto
  // con la documentación»). Todo control interactivo lleva
  // nombre accesible: el Toggle de negativas iba con
  // etiqueta vacía, el Slider de desacondicionamiento sin
  // etiqueta y la papelera de Setup sin nombre (la de
  // Ajustes ya lo tenía). Los anillos de Actividad son
  // decorativos: el dato lo leen las leyendas.
  for (const file of ["AjustesView", "SetupView"]) {
    const src = read(`ios/HSTQuest/Views/${file}.swift`);
    assert.doesNotMatch(src, /Toggle\(""\,/, file);
    assert.match(src, /Toggle\("Bloque de negativas"/, file);
    assert.match(
      src,
      /\.accessibilityLabel\("Desacondicionamiento \(días de regeneración\)"\)/,
      file,
    );
    assert.match(src, /\.accessibilityLabel\("Quitar ejercicio"\)/, file);
  }
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.equal(glass.match(/\.accessibilityHidden\(true\)/g)?.length, 2);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("Reducir movimiento iOS: sin springs con la opción activada", () => {
  // Stefano (1 ene 2027): «Corrige también Reducir
  // movimiento». Apple HIG: con accessibilityReduceMotion,
  // nada de desplazamiento/escala con spring; fundido suave
  // o cambio directo. Sin la opción, todo como antes.
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /enum AppMotion/);
  assert.match(glass, /reduceMotion \? nil : \.spring/);
  for (const file of [
    "Glass", "MapaView", "MisionView", "HeroeView", "MedalViews",
  ]) {
    const src = read(`ios/HSTQuest/Views/${file}.swift`);
    assert.match(src, /accessibilityReduceMotion/, file);
    assert.doesNotMatch(src, /withAnimation\(\.spring/, file);
    assert.doesNotMatch(src, /\.animation\(\.spring/, file);
  }
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  // Cristal solo con fundido: .move lo hace nacer con altura
  // cero y ensucia la consola de Xcode (glassEffect por frame).
  assert.doesNotMatch(mision, /\.move\(edge: \.top\)/);
  assert.doesNotMatch(mision, /\.scale\.combined/);
  assert.doesNotMatch(mision, /symbolEffect\(\.bounce/);
  assert.match(mision, /isDragging && !reduceMotion \? 0\.98 : 1/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("Reauditoría Apple iOS: diseño, componentes y accesibilidad", () => {
  // Stefano (1 ene 2027): «Vuelve a revisar punto por punto» y
  // «muy importante el diseño y los componentes». Componentes
  // nativos SwiftUI/Liquid Glass; lo imitado a mano solo donde
  // Apple no da componente (tarjeta, anillos, medalla).
  const content = read("ios/HSTQuest/ContentView.swift");
  assert.match(content, /accessibilityReduceMotion/);
  assert.doesNotMatch(content, /\.animation\(\s*\.spring/);
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /accessibilityReduceTransparency/);
  assert.match(glass, /accessibilityContrast == \.high/);
  for (const file of ["HeroeView", "MedalViews", "AjustesView", "SetupView"]) {
    const src = read(`ios/HSTQuest/Views/${file}.swift`);
    assert.match(src, /frame\(width: 44, height: 44\) \/\/ área táctil HIG/, file);
  }
  const medal = read("ios/HSTQuest/Views/MedalViews.swift");
  assert.match(medal, /accessibilityAction\(named: Text\(showingBack/);
  const crop = read("ios/HSTQuest/Views/AvatarCropView.swift");
  assert.match(crop, /accessibilityAction\(named: Text\("Mover foto a la izquierda"\)\)/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("margen iOS en capturas Pro Max: sin scenePadding", () => {
  // Stefano (1 ene 2027, iPhone 17 Pro Max): el título
  // arrancaba a 20 pt y el contenido pegado al borde.
  // .scenePadding es padding de escena/ventana y en un
  // ScrollView iPhone da casi cero; el margen del sistema
  // (16 compacto, 20 Pro Max) se aplica con pageMargin().
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /width >= 414 \? 20 : 16/);
  for (const file of [
    "MapaView", "MisionView", "HeroeView", "AjustesView",
    "SetupView", "LoginView", "AvatarCropView", "MedalViews",
  ]) {
    const src = read(`ios/HSTQuest/Views/${file}.swift`);
    assert.doesNotMatch(src, /\.scenePadding/, file);
    assert.match(src, /\.pageMargin\(\)/, file);
  }
  // Chips proporcionados: táctil 44 sin padding que hinche.
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.doesNotMatch(mision, /minHeight: 44\)[^\n]*\n\s*\.padding\(\.vertical, 6\)/);
  // Sin cabecera duplicada en Ajustes y Salir con contraste.
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  assert.doesNotMatch(ajustes, /Eyebrow\(text: String\(localized: "Ajustes"/);
  assert.match(ajustes, /Text\("Salir"\)[^\n]*foregroundStyle\(Color\.hstAccent\)/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("fondo ambiental iOS no desplaza el margen", () => {
  // Capturas tras pull (1 ene 2027, Pro Max 440 pt): título
  // en x≈20,7 pt y tarjetas en x≈10 pt. Los halos de 460 pt
  // como hijos de ZStack ensanchaban el contenedor a 460 y
  // lo centraban en 440: desplazamiento (460-440)/2 = 10 pt,
  // margen 20-10 = 10. En overlay no proponen tamaño.
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /\.overlay \{\s*ZStack \{/);
  assert.match(glass, /\.clipped\(\)\s*\.ignoresSafeArea\(\)/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /minHeight: 30/);
  const readme = read("README.es.md");
  assert.match(readme, /457 tests/);
});

test("presets de descanso iOS en píldora y leyenda sin truncar", () => {
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.ok(mision.includes("presetLabel"));
  assert.match(mision, /presetLabel\("−30 s"\)/);
  assert.match(mision, /presetLabel\("\+30 s"\)/);
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.match(glass, /minimumScaleFactor\(0\.55\)/);
});

test("consola Xcode limpia: cristal sin frames inválidos ni updates por frame", () => {
  // Stefano (1 ene 2027, tras v1.11.6): «Invalid frame
  // dimension» x13 y «glassEffect() tried to update multiple
  // times per frame» repetido. Ningún patrón que los provoca
  // puede volver.
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /final class CardFrameStore/);
  assert.match(mision, /frameStore\.frames\[exercise\.id\] = frame/);
  assert.doesNotMatch(mision, /@State private var cardFrames/);
  assert.doesNotMatch(mision, /padding\(\.vertical, -20\)/);
  assert.doesNotMatch(mision, /padding\(\.trailing, -20\)/);
  assert.match(mision, /animated: false/);
  const content = read("ios/HSTQuest/ContentView.swift");
  assert.match(content, /Group \{\s+if app\.isSaving/);
  const glass = read("ios/HSTQuest/Views/Glass.swift");
  assert.doesNotMatch(glass, /scaleEffect\(x: 1, y: 2\.2/);
  assert.match(glass, /fraction\.isFinite/);
  assert.match(glass, /frame\(width: 460, height: 460\)/);
  const mapa = read("ios/HSTQuest/Views/MapaView.swift");
  assert.doesNotMatch(mapa, /GlassEffectContainer\(spacing/);
  assert.doesNotMatch(mapa, /withAnimation\(AppMotion\.spring\(response: 0\.9/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.doesNotMatch(heroe, /withAnimation\(AppMotion\.spring\(response: 0\.9/);
  // Liquid Glass sigue presente en todas las pantallas.
  assert.match(glass, /\.glassEffect\(\.regular, in: \.rect\(cornerRadius: 26\)\)/);
  assert.match(mapa, /\.glassEffect\(/);
});
