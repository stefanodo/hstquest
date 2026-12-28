/*
 * Login nativo de Google en la app iOS SwiftUI: SDK oficial por SPM,
 * ID token al mismo endpoint de la web y audiencias web + iOS en el
 * backend. Cliente OAuth iOS real creado en Google Cloud para el
 * bundle ID com.stefanodo.hstquest; su Client ID (identificador
 * público, no secreto) vive en Info.plist.
 */
import { test, beforeAll as before, afterAll as after } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import { createApp } from "../server/app.ts";
import { googleAudiences, isGoogleAudience } from "../server/auth.ts";
import { MemoryRepository } from "../server/repository.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

let server: Server;
let base: string;

before(async () => {
  server = createApp(new MemoryRepository()).listen(0);
  await new Promise<void>((r) => server.once("listening", r));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
});
after(() => server.close());

test("audiencias Google: cliente web y cliente iOS, nada más", () => {
  const prevWeb = process.env.GOOGLE_CLIENT_ID;
  const prevIos = process.env.GOOGLE_IOS_CLIENT_ID;
  try {
    process.env.GOOGLE_CLIENT_ID = "web.apps.googleusercontent.com";
    process.env.GOOGLE_IOS_CLIENT_ID = "ios.apps.googleusercontent.com";
    assert.deepEqual(googleAudiences().sort(), [
      "ios.apps.googleusercontent.com",
      "web.apps.googleusercontent.com",
    ]);
    // La app iOS emite con serverClientID = cliente web: esa
    // audiencia entra por el mismo endpoint que la web.
    assert.equal(isGoogleAudience("web.apps.googleusercontent.com"), true);
    assert.equal(isGoogleAudience("ios.apps.googleusercontent.com"), true);
    assert.equal(isGoogleAudience("otro.apps.googleusercontent.com"), false);
    delete process.env.GOOGLE_IOS_CLIENT_ID;
    assert.deepEqual(googleAudiences(), ["web.apps.googleusercontent.com"]);
  } finally {
    if (prevWeb === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prevWeb;
    if (prevIos === undefined) delete process.env.GOOGLE_IOS_CLIENT_ID;
    else process.env.GOOGLE_IOS_CLIENT_ID = prevIos;
  }
});

test("GET /api/auth/config expone el cliente iOS (null sin configurar)", async () => {
  const res = await fetch(`${base}/api/auth/config`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.googleIosClientId, null);
});

test("POST /api/auth/google rechaza un token mal formado con 401", async () => {
  const res = await fetch(`${base}/api/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential: "token-sin-formato-jwt" }),
  });
  const body = await res.json();
  // Sin Google configurado en tests puede ser 501; con él, 401.
  assert.ok([401, 501].includes(res.status), `status ${res.status}`);
  assert.equal(typeof body.error.code, "string");
});

test("SDK oficial de Google por SPM en el proyecto Xcode", () => {
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  assert.match(pbx, /XCRemoteSwiftPackageReference "GoogleSignIn-iOS"/);
  assert.match(pbx, /repositoryURL = "https:\/\/github\.com\/google\/GoogleSignIn-iOS";/);
  assert.match(pbx, /productName = GoogleSignIn;/);
  assert.match(pbx, /GoogleSignIn in Frameworks/);
  // Sigue sin entitlement de Sign in with Apple (cuenta gratuita).
  assert.doesNotMatch(pbx, /com\.apple\.developer\.appleid/);
});

test("Info.plist declara el Client ID iOS real y su esquema URL invertido", () => {
  const plist = read("ios/HSTQuest/Info.plist");
  const clientId =
    "1093028661271-e4ffujv3m7rj20d3h1i8a6s88qi4n8vo.apps.googleusercontent.com";
  assert.match(
    plist,
    new RegExp(`<key>GIDClientID</key>\\s*<string>${clientId}</string>`),
  );
  // Esquema URL = forma invertida del mismo Client ID, como pide el SDK.
  assert.match(
    plist,
    /<string>com\.googleusercontent\.apps\.1093028661271-e4ffujv3m7rj20d3h1i8a6s88qi4n8vo<\/string>/,
  );
  assert.match(plist, /<key>CFBundleURLTypes<\/key>/);
  // Sin rastro del marcador anterior.
  assert.doesNotMatch(plist, /REEMPLAZAR-CLIENT-ID-IOS/);
});

test("la app entra con Google nativo y cierra sesión del SDK", () => {
  const auth = read("ios/HSTQuest/Services/AuthService.swift");
  assert.match(auth, /import GoogleSignIn/);
  assert.match(auth, /GIDConfiguration\(/);
  assert.match(auth, /serverClientID: serverClientId/);
  assert.match(auth, /signIn\(\s*withPresenting: presenter\s*\)/);
  assert.match(auth, /idToken\?\.tokenString/);
  assert.match(auth, /GIDSignIn\.sharedInstance\.handle\(url\)/);
  assert.match(auth, /GIDSignIn\.sharedInstance\.signOut\(\)/);
  // Sin Client ID real, error honesto con el paso exacto.
  assert.match(auth, /com\.stefanodo\.hstquest/);
  assert.match(auth, /GOOGLE_IOS_CLIENT_ID/);

  const api = read("ios/HSTQuest/Services/APIClient.swift");
  assert.match(api, /func loginGoogle\(credential: String\)/);
  assert.match(api, /api\/auth\/google/);

  const state = read("ios/HSTQuest/AppState.swift");
  assert.match(state, /func signInWithGoogle\(\) async throws/);
  assert.match(state, /auth\.signOutGoogle\(\)/);

  const app = read("ios/HSTQuest/HSTQuestApp.swift");
  assert.match(app, /onOpenURL/);

  const login = read("ios/HSTQuest/Views/LoginView.swift");
  assert.match(login, /try await app\.signInWithGoogle\(\)/);
  assert.doesNotMatch(login, /siguiente fase/);
  // Apple sigue presente sin prometer acceso con cuenta gratuita.
  assert.match(login, /SignInWithAppleButton/);
  assert.match(login, /cuenta de pago de Apple Developer/);
});

test("README y CHANGELOG documentan el login Google iOS y su paso en Google Cloud", () => {
  const readme = read("README.es.md");
  assert.match(readme, /GOOGLE_IOS_CLIENT_ID/);
  assert.match(readme, /GoogleSignIn-iOS/);
  assert.match(readme, /com\.stefanodo\.hstquest/);
  const changelog = read("CHANGELOG.md");
  assert.match(changelog, /login nativo de Google/i);
});
