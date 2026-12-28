/*
 * Tests de la conexión con Apple Health en la app iOS: capability y
 * entitlement firmables con cuenta gratuita, permiso solo al conectar,
 * peso sin duplicados, entrenamiento al completar y privacidad (nada
 * de salud sale del dispositivo).
 */
import { test } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) => existsSync(new URL(`../${path}`, import.meta.url));

test("capability HealthKit y entitlement en el proyecto, sin Sign in with Apple", () => {
  assert.equal(exists("ios/HSTQuest/HSTQuest.entitlements"), true);
  const ent = read("ios/HSTQuest/HSTQuest.entitlements");
  assert.match(ent, /com\.apple\.developer\.healthkit/);
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  assert.match(pbx, /com\.apple\.HealthKit = \{/);
  assert.equal(pbx.match(/CODE_SIGN_ENTITLEMENTS = HSTQuest\/HSTQuest\.entitlements;/g)?.length, 2);
  // El entitlement no es un recurso del bundle.
  assert.match(pbx, /membershipExceptions = \(\s*HSTQuest\.entitlements,\s*Info\.plist,/);
  // Sign in with Apple sigue fuera: el Personal Team no puede firmarlo.
  assert.doesNotMatch(ent, /appleid/);
  const plist = read("ios/HSTQuest/Info.plist");
  assert.match(plist, /NSHealthShareUsageDescription/);
  assert.match(plist, /NSHealthUpdateUsageDescription/);
  assert.match(plist, /solo si lo autorizas/);
});

test("permiso solo al conectar desde Ajustes, app funcional si deniega", () => {
  const health = read("ios/HSTQuest/Services/HealthKitManager.swift");
  assert.match(health, /requestAuthorization\(\s*toShare: \[bodyMassType, workoutType\],\s*read: \[bodyMassType\]/);
  assert.match(health, /sharingDenied/);
  assert.match(health, /registro manual/);
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  assert.match(ajustes, /Conectar con Apple Health/);
  assert.match(ajustes, /Desconectar Apple Health/);
  assert.match(ajustes, /app\.health\.connect\(\)/);
  assert.match(ajustes, /app\.health\.disconnect\(\)/);
  // Al abrir la app no se pide permiso de Salud: bootstrap solo lee
  // si ya estaba conectado. El único requestAuthorization de
  // AppState es el de notificaciones locales Plus, al activar un
  // recordatorio en Ajustes.
  const app = read("ios/HSTQuest/AppState.swift");
  assert.doesNotMatch(app, /requestAuthorization\(\s*toShare/);
  assert.match(app, /center\.requestAuthorization\(options: \[\.alert, \.sound\]\)/);
  assert.match(app, /refreshLatestWeight\(\)/);
});

test("peso: precarga desde Salud y escritura sin duplicados", () => {
  const health = read("ios/HSTQuest/Services/HealthKitManager.swift");
  assert.match(health, /bodyMass/);
  assert.match(health, /HKSampleQuery/);
  assert.match(health, /HKMetadataKeySyncIdentifier/);
  assert.match(health, /shouldWriteWeight/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /Último peso en Apple Health/);
  assert.match(heroe, /weightText = HSTLogic\.fmt\(kg, locale: \.app\)/);
  const app = read("ios/HSTQuest/AppState.swift");
  assert.match(app, /health\.saveWeight\(kg: kg\)/);
});

test("entrenamiento en Salud al completar la sesión, sin duplicar", () => {
  const health = read("ios/HSTQuest/Services/HealthKitManager.swift");
  assert.match(health, /traditionalStrengthTraining/);
  assert.match(health, /HKWorkoutBuilder/);
  assert.match(health, /estimatedDuration\(totalSets:/);
  assert.match(health, /workoutSyncID\(cycle:/);
  const app = read("ios/HSTQuest/AppState.swift");
  assert.match(app, /health\.saveWorkout\(/);
});

test("privacidad: nada de salud sale del dispositivo ni a terceros", () => {
  const health = read("ios/HSTQuest/Services/HealthKitManager.swift");
  assert.doesNotMatch(health, /URLSession|https?:\/\//);
  assert.match(health, /sin publicidad|publicidad ni minería/);
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  assert.match(ajustes, /sin enviar datos de salud a ningún servidor/);
  const swiftTests = read("ios/HSTQuestTests/HSTLogicTests.swift");
  assert.match(swiftTests, /HealthKitLogicTests/);
  assert.match(swiftTests, /pesoNoSeDuplica/);
});

test("éxito de Health visible y verificado, sin duplicar al reintentar", () => {
  const health = read("ios/HSTQuest/Services/HealthKitManager.swift");
  // La lectura del último peso se espera de verdad: antes la query
  // devolvía el control al instante y guardar peso decidía con un
  // valor viejo.
  assert.match(health, /withCheckedContinuation/);
  assert.match(health, /enum WriteResult/);
  assert.match(health, /lastSuccessMessage = String\(localized: "Apple Health conectado/);
  assert.match(health, /Peso guardado en Apple Health/);
  assert.match(health, /Entrenamiento guardado en Apple Health/);
  assert.match(health, /sin duplicar/);
  // Comprobación previa por identificador de sincronización.
  assert.match(health, /predicateForObjects\(\s*withMetadataKey: HKMetadataKeySyncIdentifier/);
  assert.match(health, /Conectado a medias/);
  const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
  assert.match(ajustes, /lastSuccessMessage/);
  assert.match(ajustes, /checkmark\.circle\.fill/);
  const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
  assert.match(heroe, /lastSuccessMessage/);
  const mision = read("ios/HSTQuest/Views/MisionView.swift");
  assert.match(mision, /Entrenamiento guardado en Apple Health/);
  assert.match(mision, /celebration\.health\.isSuccess/);
  const app = read("ios/HSTQuest/AppState.swift");
  assert.match(app, /health: HealthKitManager\.WriteResult/);
  const swiftTests = read("ios/HSTQuestTests/HSTLogicTests.swift");
  assert.match(swiftTests, /resultadoDeEscrituraDistingueExito/);
});
