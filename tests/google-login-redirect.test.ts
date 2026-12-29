/*
 * Login de Google en iOS por redirect (29 dic 2026).
 *
 * Regresión: con el COOP ya corregido a same-origin-allow-popups
 * (v1.8.2), el login en producción seguía fallando en el móvil. En
 * iOS el popup de GIS no es fiable por ITP: la credencial no vuelve
 * a la página y el usuario se queda en gsi/transform. Google pide
 * modo redirect en navegadores iOS: POST de Google a
 * /api/auth/google/redirect con credential + g_csrf_token, sesión
 * creada en servidor y redirección a /mapa. El resto de navegadores
 * sigue en popup con FedCM.
 */
import { test, beforeAll as before, afterAll as after } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import { createApp } from "../server/app.ts";
import { MemoryRepository } from "../server/repository.ts";
import { googleLoginMode, isIosWebKit } from "../src/lib/google-login-mode.ts";

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const IPAD_DESKTOP_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
const CHROME_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36";

test("iOS (iPhone, iPad disfrazado de Mac) va en redirect con login_uri propio", () => {
  assert.equal(isIosWebKit(IPHONE_UA, 5), true);
  assert.equal(isIosWebKit(IPAD_DESKTOP_UA, 5), true);
  assert.deepEqual(googleLoginMode(IPHONE_UA, 5, "https://hstquest.com"), {
    ux_mode: "redirect",
    login_uri: "https://hstquest.com/api/auth/google/redirect",
  });
});

test("escritorio y Android siguen en popup", () => {
  assert.equal(isIosWebKit(CHROME_UA, 0), false);
  assert.equal(isIosWebKit(IPAD_DESKTOP_UA, 0), false);
  assert.deepEqual(googleLoginMode(CHROME_UA, 0, "https://hstquest.com"), {
    ux_mode: "popup",
  });
  assert.deepEqual(googleLoginMode(ANDROID_UA, 5, "https://hstquest.com"), {
    ux_mode: "popup",
  });
});

test("cabeceras del sitio estático dejan pasar redirect y FedCM", () => {
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as {
    headers: { headers: { key: string; value: string }[] }[];
  };
  const all = vercel.headers.flatMap((b) => b.headers);
  const csp = all.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
  // Sin accounts.google.com en form-action, la CSP bloquea el envío
  // del formulario de redirect hacia Google.
  assert.match(csp, /form-action 'self' https:\/\/accounts\.google\.com/);
  const permissions = all.find((h) => h.key === "Permissions-Policy")?.value ?? "";
  // FedCM del botón en Chrome necesita delegar identity-credentials-get
  // al iframe de Google; sin esto el selector puede no abrir.
  assert.match(
    permissions,
    /identity-credentials-get=\(self "https:\/\/accounts\.google\.com"\)/
  );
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

const postRedirect = (body: Record<string, string>, cookie?: string) =>
  fetch(`${base}/api/auth/google/redirect`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: new URLSearchParams(body).toString(),
  });

test("redirect sin CSRF válido vuelve a /login?error=google sin sesión", async () => {
  for (const [body, cookie] of [
    [{ credential: "x", g_csrf_token: "abc" }, undefined],
    [{ credential: "x", g_csrf_token: "abc" }, "g_csrf_token=otro"],
    [{ credential: "x" }, "g_csrf_token=abc"],
  ] as const) {
    const res = await postRedirect(body, cookie);
    assert.equal(res.status, 303);
    assert.equal(res.headers.get("location"), "/login?error=google");
    assert.equal(res.headers.get("set-cookie"), null);
  }
});

test("redirect con CSRF válido pero credencial mala vuelve a /login?error=google", async () => {
  const res = await postRedirect(
    { credential: "token-sin-formato-jwt", g_csrf_token: "abc123" },
    "g_csrf_token=abc123"
  );
  assert.equal(res.status, 303);
  assert.equal(res.headers.get("location"), "/login?error=google");
  assert.equal(res.headers.get("set-cookie"), null);
});

test("GET a la ruta de redirect vuelve a /login?error=google, sin 404 JSON ni sesión", async () => {
  // Regresión (29 dic 2026): en el Preview de develop, el SSO de
  // Vercel intercepta el POST cross-site de Google (su cookie no
  // viaja por SameSite) y devuelve al navegador con un GET a la
  // misma URL, ya sin credencial. Ese GET caía en el 404 JSON
  // «Endpoint no encontrado» en pantalla completa. Debe volver a
  // /login?error=google, sin crear sesión ni aceptar credencial
  // por GET aunque venga en la query.
  for (const path of [
    "/api/auth/google/redirect",
    "/api/auth/google/redirect?credential=x&g_csrf_token=y",
  ]) {
    const res = await fetch(`${base}${path}`, { redirect: "manual" });
    assert.equal(res.status, 303);
    assert.equal(res.headers.get("location"), "/login?error=google");
    assert.equal(res.headers.get("set-cookie"), null);
  }
});
