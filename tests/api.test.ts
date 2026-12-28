/*
 * Tests de la API: DTOs, errores uniformes, auth y Swagger/OpenAPI.
 * Levanta el Express real en un puerto efímero y lo prueba con fetch.
 */
import { test, beforeAll as before, afterAll as after } from "vitest";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { createApp, docsRequireAuth } from "../server/app.ts";
import { MemoryRepository } from "../server/repository.ts";
import { DemoLoginDto, QuestStateDto } from "../server/dtos.ts";
import { openApiDocument } from "../server/openapi.ts";

let server: Server;
let base: string;

before(async () => {
  server = createApp(new MemoryRepository()).listen(0);
  await new Promise<void>((r) => server.once("listening", r));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
});
after(() => server.close());

const validState = {
  profile: { name: "Héroe", variant: "full", negatives: false, decond: 12, cycle: 1 },
  exercises: [{ id: "s", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 }],
  progress: { current: 0, completed: {}, checks: {} },
  xp: 0,
  weightLogs: [],
  phase: "training",
  regenStart: null,
  theme: "auto",
  createdAt: new Date().toISOString(),
};

async function demoCookie(name = "Tester"): Promise<string> {
  const res = await fetch(`${base}/api/auth/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie") || "";
  assert.match(cookie, /hst_session=/);
  assert.match(cookie, /HttpOnly/);
  return cookie.split(";")[0];
}

test("GET /api/health responde ok", async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
});

test("GET /api/auth/config declara demo sin Google configurado", async () => {
  const res = await fetch(`${base}/api/auth/config`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.demoEnabled, true);
  assert.equal(body.googleClientId, null);
});

test("sin sesión, /api/state devuelve 401 con error uniforme", async () => {
  const res = await fetch(`${base}/api/state`);
  const body = await res.json();
  assert.equal(res.status, 401);
  assert.equal(body.error.code, "UNAUTHORIZED");
  assert.equal(typeof body.error.message, "string");
});

test("login demo crea sesión y /api/auth/me devuelve el usuario", async () => {
  const cookie = await demoCookie("Stefano Test");
  const res = await fetch(`${base}/api/auth/me`, { headers: { cookie } });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.user.name, "Stefano Test");
  assert.equal(body.user.provider, "demo");
});

test("DTO inválido en login demo devuelve 400 VALIDATION_ERROR", async () => {
  const res = await fetch(`${base}/api/auth/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "" }),
  });
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.equal(body.error.code, "VALIDATION_ERROR");
});

test("guardar y leer el estado de la quest por cuenta", async () => {
  const cookie = await demoCookie("Guardador");
  const put = await fetch(`${base}/api/state`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(validState),
  });
  assert.equal(put.status, 200);
  const get = await fetch(`${base}/api/state`, { headers: { cookie } });
  const body = await get.json();
  assert.equal(body.state.profile.name, "Héroe");
  assert.equal(body.state.exercises[0].rm5, 90);
});

test("estado con DTO inválido (decond fuera de 9–14) devuelve 400 uniforme", async () => {
  const cookie = await demoCookie("Invalido");
  const bad = structuredClone(validState);
  bad.profile.decond = 30;
  const res = await fetch(`${base}/api/state`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(bad),
  });
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.equal(body.error.code, "VALIDATION_ERROR");
  assert.match(body.error.message, /decond/);
});

test("regresión Zod 4: array sobredimensionado se rechaza con 400 sin acumular issues", async () => {
  // GHSA-mrhx-c7xc-m3w5 (zod 3): validar colecciones grandes sin tope
  // acumulaba un issue por elemento y agotaba la memoria. Con Zod 4 y los
  // topes de los DTOs, el rechazo es un único 400 acotado.
  const cookie = await demoCookie("Sobredimensionado");
  const huge = structuredClone(validState) as typeof validState & {
    weightLogs: { date: string; kg: number }[];
  };
  huge.weightLogs = Array.from({ length: 5001 }, () => ({
    date: new Date().toISOString(),
    kg: 80,
  }));
  const res = await fetch(`${base}/api/state`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(huge),
  });
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.equal(body.error.code, "VALIDATION_ERROR");
  assert.match(body.error.message, /weightLogs/);
});

test("regresión Zod 4: 10.000 ejercicios inválidos no disparan los issues", () => {
  const huge = {
    ...validState,
    exercises: Array.from({ length: 10_000 }, () => ({
      id: "",
      name: "",
      group: "upper",
      sets: 99,
      rm15: -1,
      rm10: -1,
      rm5: -1,
    })),
  };
  const result = QuestStateDto.safeParse(huge);
  assert.equal(result.success, false);
  if (!result.success) {
    // El tope .max(30) corta en seco: un puñado de issues, no decenas de miles.
    assert.ok(result.error.issues.length <= 5, `issues: ${result.error.issues.length}`);
  }
});

test("checks con nulls de clientes antiguos se normalizan a false, no 400", async () => {
  // Regresión: un cliente antiguo enviaba [null, null, true] al marcar la
  // serie 3 sin las anteriores y el DTO respondía «expected boolean,
  // received null». El DTO ahora normaliza null → false al leer.
  const cookie = await demoCookie("Legacy Checks");
  const legacy = structuredClone(validState) as typeof validState & {
    progress: { checks: Record<string, Record<string, (boolean | null)[]>> };
  };
  legacy.progress.checks = { 0: { s: [null, null, true] } };
  const put = await fetch(`${base}/api/state`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(legacy),
  });
  assert.equal(put.status, 200);
  const get = await fetch(`${base}/api/state`, { headers: { cookie } });
  const body = await get.json();
  assert.deepEqual(body.state.progress.checks, { 0: { s: [false, false, true] } });
});

test("los datos de una cuenta no se filtran a otra", async () => {
  const a = await demoCookie("Cuenta A");
  await fetch(`${base}/api/state`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", cookie: a },
    body: JSON.stringify(validState),
  });
  const b = await demoCookie("Cuenta B");
  const res = await fetch(`${base}/api/state`, { headers: { cookie: b } });
  assert.equal((await res.json()).state, null);
});

test("DELETE /api/state reinicia la quest", async () => {
  const cookie = await demoCookie("Reiniciador");
  await fetch(`${base}/api/state`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(validState),
  });
  const del = await fetch(`${base}/api/state`, { method: "DELETE", headers: { cookie } });
  assert.equal(del.status, 200);
  const get = await fetch(`${base}/api/state`, { headers: { cookie } });
  assert.equal((await get.json()).state, null);
});

test("endpoint desconocido devuelve 404 uniforme", async () => {
  const res = await fetch(`${base}/api/no-existe`);
  const body = await res.json();
  assert.equal(res.status, 404);
  assert.equal(body.error.code, "NOT_FOUND");
});

test("login Google sin configurar devuelve 501, no finge funcionar", async () => {
  const res = await fetch(`${base}/api/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential: "token-de-prueba-largo" }),
  });
  assert.equal(res.status, 501);
  assert.equal((await res.json()).error.code, "GOOGLE_NOT_CONFIGURED");
});

test("los DTOs Zod validan en solitario", () => {
  assert.equal(DemoLoginDto.safeParse({ name: "Ana" }).success, true);
  assert.equal(DemoLoginDto.safeParse({ name: "" }).success, false);
  assert.equal(QuestStateDto.safeParse(validState).success, true);
  assert.equal(QuestStateDto.safeParse({ ...validState, xp: -1 }).success, false);
});

test("OpenAPI generado desde los DTOs documenta endpoints, error y auth", () => {
  const doc = openApiDocument() as {
    openapi: string;
    paths: Record<string, unknown>;
    components: { schemas: Record<string, unknown>; securitySchemes: Record<string, unknown> };
  };
  assert.match(doc.openapi, /^3\./);
  for (const p of ["/api/health", "/api/auth/google", "/api/auth/demo", "/api/auth/me", "/api/state"]) {
    assert.ok(doc.paths[p], `falta ${p} en OpenAPI`);
  }
  assert.ok(doc.components.schemas.QuestState);
  assert.ok(doc.components.schemas.Error);
  assert.ok(doc.components.securitySchemes.sessionCookie);
});

test("GET /api/openapi.json y /api/docs (Swagger UI) responden", async () => {
  const spec = await fetch(`${base}/api/openapi.json`);
  assert.equal(spec.status, 200);
  assert.match((await spec.json()).openapi, /^3\./);
  const docs = await fetch(`${base}/api/docs`);
  assert.equal(docs.status, 200);
  assert.match(await docs.text(), /swagger-ui/i);
});

test("docsRequireAuth: producción protege, Preview y local abren", () => {
  assert.equal(docsRequireAuth({ VERCEL_ENV: "production" }), true);
  assert.equal(docsRequireAuth({ VERCEL_ENV: "preview", NODE_ENV: "production" }), false);
  assert.equal(docsRequireAuth({ VERCEL_ENV: "development" }), false);
  assert.equal(docsRequireAuth({ NODE_ENV: "production" }), true);
  assert.equal(docsRequireAuth({}), false);
});

test("en producción /api/docs y /api/openapi.json exigen sesión; en Preview, abiertos", async () => {
  const previous = process.env.VERCEL_ENV;
  try {
    process.env.VERCEL_ENV = "production";
    assert.equal((await fetch(`${base}/api/docs`)).status, 401);
    assert.equal((await fetch(`${base}/api/openapi.json`)).status, 401);
    const cookie = await demoCookie("Docs");
    const docs = await fetch(`${base}/api/docs`, { headers: { Cookie: cookie } });
    assert.equal(docs.status, 200);
    assert.match(await docs.text(), /swagger-ui/i);
    const spec = await fetch(`${base}/api/openapi.json`, { headers: { Cookie: cookie } });
    assert.equal(spec.status, 200);

    process.env.VERCEL_ENV = "preview";
    assert.equal((await fetch(`${base}/api/docs`)).status, 200);
    assert.equal((await fetch(`${base}/api/openapi.json`)).status, 200);
  } finally {
    if (previous === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previous;
  }
});
