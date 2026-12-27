/*
 * Tests de la app iOS con Capacitor y de su no-conflicto con la web:
 * base de API por origen, CORS acotado a orígenes nativos, cookie de
 * sesión cross-site solo para la app, y configuración iOS/Vercel.
 */
import { test, beforeAll as before, afterAll as after } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import {
  PRODUCTION_API_BASE,
  apiUrl,
  isNativeApp,
  resolveApiBase,
  resolveAssetUrl,
} from "../src/lib/api-base.ts";
import { createApp } from "../server/app.ts";
import { MemoryRepository } from "../server/repository.ts";
import { isNativeAppOrigin } from "../server/auth.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("en la web la API sigue same-origin, sin cambios", () => {
  assert.equal(resolveApiBase({ protocol: "https:", hostname: "hst-quest.vercel.app" }), "");
  assert.equal(resolveApiBase({ protocol: "http:", hostname: "localhost" }), "");
  assert.equal(isNativeApp({ protocol: "https:", hostname: "hst-quest.vercel.app" }), false);
  assert.equal(apiUrl("/api/state", ""), "/api/state");
  assert.equal(resolveAssetUrl("/api/avatar?v=1", ""), "/api/avatar?v=1");
});

test("en la app iOS la API es la de producción en Vercel por HTTPS", () => {
  const loc = { protocol: "capacitor:", hostname: "localhost" };
  assert.equal(isNativeApp(loc), true);
  assert.equal(resolveApiBase(loc), PRODUCTION_API_BASE);
  assert.equal(apiUrl("/api/state", PRODUCTION_API_BASE), "https://hst-quest.vercel.app/api/state");
  assert.equal(
    resolveAssetUrl("/api/progress-photos/c1-s1?v=2", PRODUCTION_API_BASE),
    "https://hst-quest.vercel.app/api/progress-photos/c1-s1?v=2"
  );
  assert.equal(resolveAssetUrl(null, PRODUCTION_API_BASE), null);
  assert.equal(resolveAssetUrl("https://example.com/foto.png", PRODUCTION_API_BASE), "https://example.com/foto.png");
});

test("VITE_API_BASE_URL permite apuntar a otro backend sin tocar código", () => {
  assert.equal(
    resolveApiBase({ protocol: "capacitor:", hostname: "localhost" }, "https://preview.example.com/"),
    "https://preview.example.com"
  );
  assert.equal(resolveApiBase({ protocol: "https:", hostname: "x" }, "  "), "");
});

test("solo los orígenes nativos conocidos reciben CORS", () => {
  assert.equal(isNativeAppOrigin("capacitor://localhost"), true);
  assert.equal(isNativeAppOrigin("https://localhost"), true);
  assert.equal(isNativeAppOrigin("https://hst-quest.vercel.app"), false);
  assert.equal(isNativeAppOrigin("https://evil.example.com"), false);
  assert.equal(isNativeAppOrigin(undefined), false);
});

let server: Server;
let base: string;
before(async () => {
  server = createApp(new MemoryRepository()).listen(0);
  await new Promise<void>((r) => server.once("listening", r));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
});
after(() => server.close());

test("CORS: preflight desde la app iOS se acepta con credenciales", async () => {
  const res = await fetch(`${base}/api/state`, {
    method: "OPTIONS",
    headers: {
      Origin: "capacitor://localhost",
      "Access-Control-Request-Method": "PUT",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("access-control-allow-origin"), "capacitor://localhost");
  assert.equal(res.headers.get("access-control-allow-credentials"), "true");
});

test("CORS: un sitio web de terceros no recibe cabeceras CORS", async () => {
  const res = await fetch(`${base}/api/auth/config`, {
    headers: { Origin: "https://evil.example.com" },
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), null);
});

test("cookie de sesión: SameSite=None; Secure solo para la app nativa", async () => {
  const native = await fetch(`${base}/api/auth/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "capacitor://localhost" },
    body: JSON.stringify({ name: "Tester iOS" }),
  });
  assert.equal(native.status, 200);
  assert.equal(native.headers.get("access-control-allow-origin"), "capacitor://localhost");
  const nativeCookie = native.headers.get("set-cookie") || "";
  assert.match(nativeCookie, /SameSite=None/);
  assert.match(nativeCookie, /Secure/);
  assert.match(nativeCookie, /HttpOnly/);

  const web = await fetch(`${base}/api/auth/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Tester Web" }),
  });
  const webCookie = web.headers.get("set-cookie") || "";
  assert.match(webCookie, /SameSite=Lax/);
});

test("Capacitor empaqueta el build local y nunca carga la web remota", () => {
  const config = read("capacitor.config.ts");
  assert.match(config, /appId: "com\.stefanodo\.hstquest"/);
  assert.match(config, /webDir: "dist"/);
  assert.doesNotMatch(config, /url:\s*["']https?:\/\//);
  const pkg = JSON.parse(read("package.json")) as {
    dependencies: Record<string, string>;
    scripts: Record<string, string>;
  };
  assert.ok(pkg.dependencies["@capacitor/core"]);
  assert.ok(pkg.dependencies["@capacitor/ios"]);
  assert.match(pkg.scripts["ios:sync"], /cap sync ios/);
});

test("el proyecto iOS existe con bundle ID, permisos y versión alineados", () => {
  const pbx = read("ios/App/App.xcodeproj/project.pbxproj");
  assert.match(pbx, /PRODUCT_BUNDLE_IDENTIFIER = com\.stefanodo\.hstquest;/);
  assert.match(pbx, /MARKETING_VERSION = 1\.1\.0;/);
  const plist = read("ios/App/App/Info.plist");
  assert.match(plist, /NSCameraUsageDescription/);
  assert.match(plist, /NSPhotoLibraryUsageDescription/);
  assert.match(plist, /HST Quest/);
  // Sin entitlement de Sign in with Apple: con cuenta gratuita Xcode no
  // podría firmar; se añade al pagar la membresía (documentado en README).
  assert.doesNotMatch(pbx, /com\.apple\.developer\.appleid/);
});

test("Vercel no despliega la app iOS: ios/ queda fuera del build web", () => {
  const vercelIgnore = read(".vercelignore");
  assert.match(vercelIgnore, /^ios\/$/m);
  const vercel = JSON.parse(read("vercel.json")) as {
    buildCommand: string;
    outputDirectory: string;
  };
  assert.equal(vercel.buildCommand, "npm run build");
  assert.equal(vercel.outputDirectory, "dist");
  const dockerIgnore = read(".dockerignore");
  assert.match(dockerIgnore, /^ios$/m);
});

test("el README documenta iOS, cuenta gratuita y Sign in with Apple", () => {
  const readme = read("README.md");
  assert.match(readme, /## App iOS con Capacitor/);
  assert.match(readme, /com\.stefanodo\.hstquest/);
  assert.match(readme, /7 días/);
  assert.match(readme, /Sign in with Apple/);
  assert.match(readme, /cuenta de pago/);
});
