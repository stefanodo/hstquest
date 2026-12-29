/*
 * Login de Google en popup para todos los navegadores (29 dic 2026).
 *
 * Regresión: en `develop` se probó un modo redirect para iOS
 * (detección de navegador, POST /api/auth/google/redirect con CSRF,
 * entrada serverless propia y GET de vuelta a /login?error=google) y
 * Stefano ordenó revertirlo entero: el popup de la v1.8.2 funcionaba
 * a ratos en el móvil y es el comportamiento que se queda, también en
 * iOS/Safari y Chrome iOS. Este test garantiza que no queda rastro
 * del redirect: ni ruta en Express/OpenAPI, ni entrada serverless, ni
 * módulo de detección de modo, ni la apertura de `form-action` en la
 * CSP que solo servía a aquel flujo.
 *
 * Lo único que se conserva de aquel cambio es la delegación
 * `identity-credentials-get` a accounts.google.com en la
 * Permissions-Policy: no era solo del redirect, es la que necesita el
 * iframe de Google para el selector FedCM del botón en modo popup en
 * Chrome (`use_fedcm_for_button`). Y el COOP
 * `same-origin-allow-popups` de la v1.8.2 sigue intacto.
 */
import { test, beforeAll as before, afterAll as after } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import type { Server } from "node:http";
import { createApp } from "../server/app.ts";
import { MemoryRepository } from "../server/repository.ts";

let server: Server;
let base: string;

before(async () => {
  server = createApp(new MemoryRepository()).listen(0);
  await new Promise<void>((r) => server.once("listening", r));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
});
after(() => server.close());

test("no existe ruta de redirect de Google: POST y GET caen en el 404 de la API, sin sesión", async () => {
  const post = await fetch(`${base}/api/auth/google/redirect`, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ credential: "x", g_csrf_token: "abc" }).toString(),
  });
  assert.equal(post.status, 404);
  assert.equal(post.headers.get("set-cookie"), null);

  const get = await fetch(`${base}/api/auth/google/redirect`, { redirect: "manual" });
  assert.equal(get.status, 404);
  assert.equal(get.headers.get("set-cookie"), null);

  // Sin rastro en el contrato ni en el código: ni endpoint en
  // OpenAPI/tipos generados, ni entrada serverless, ni detección de
  // modo por navegador en el frontend.
  for (const file of ["openapi.json", "src/services/api-types.ts", "server/app.ts", "server/openapi.ts", "src/pages/Login.tsx"]) {
    assert.ok(
      !readFileSync(file, "utf8").includes("auth/google/redirect"),
      `${file} no debe mencionar la ruta de redirect`
    );
  }
  assert.equal(existsSync("api/auth/google/redirect.ts"), false);
  assert.equal(existsSync("src/lib/google-login-mode.ts"), false);
  const login = readFileSync("src/pages/Login.tsx", "utf8");
  assert.match(login, /ux_mode: "popup"/);
  assert.ok(!login.includes("login_uri"), "Login.tsx no debe pasar login_uri a Google");
});

test("cabeceras: form-action cerrado, FedCM del popup delegado y COOP de la v1.8.2", () => {
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as {
    headers: { headers: { key: string; value: string }[] }[];
  };
  const all = vercel.headers.flatMap((b) => b.headers);
  const csp = all.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
  // La apertura a accounts.google.com solo servía al redirect.
  assert.match(csp, /form-action 'self';/);
  assert.ok(!/form-action[^;]*accounts\.google\.com/.test(csp));
  const permissions = all.find((h) => h.key === "Permissions-Policy")?.value ?? "";
  // Se conserva: delega FedCM al iframe de Google para el botón popup.
  assert.match(
    permissions,
    /identity-credentials-get=\(self "https:\/\/accounts\.google\.com"\)/
  );
  const coop = all.find((h) => h.key === "Cross-Origin-Opener-Policy")?.value ?? "";
  assert.equal(coop, "same-origin-allow-popups");
});
