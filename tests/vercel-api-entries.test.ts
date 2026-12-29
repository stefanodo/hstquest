/*
 * Entradas serverless de Vercel (29 dic 2026).
 *
 * Regresión: el login de Google en iOS por redirect hacía POST a
 * /api/auth/google/redirect y Vercel devolvía su 404 NOT_FOUND tras
 * elegir cuenta. La ruta existía en Express, pero en Vercel cada
 * fichero de api/ es una función: api/auth/[action].ts solo cubre un
 * segmento (/api/auth/google) y no dos (/api/auth/google/redirect).
 * Sin su entrada api/auth/google/redirect.ts, la petición ni llega
 * al servidor. Este test exige una entrada por cada ruta de
 * server/app.ts, con [param] cubriendo un único segmento.
 */
import { test } from "vitest";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function apiEntries(dir: string, prefix = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) return apiEntries(join(dir, entry.name), path);
    return entry.name.endsWith(".ts") ? [path.replace(/\.ts$/, "")] : [];
  });
}

function entryPattern(entry: string): RegExp {
  const source = entry
    .split("/")
    .map((segment) =>
      /^\[.+\]$/.test(segment)
        ? "[^/]+"
        : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    )
    .join("/");
  return new RegExp(`^${source}$`);
}

test("cada ruta de server/app.ts tiene entrada serverless en api/", () => {
  const app = readFileSync(join(root, "server/app.ts"), "utf8");
  const routes = [
    ...app.matchAll(/api\.(?:get|post|put|patch|delete)\(\s*"([^"]+)"/g),
  ].map((match) => `/api${match[1].replace(/:[^/]+/g, "x")}`);
  assert.ok(routes.includes("/api/auth/google/redirect"));
  const patterns = apiEntries(join(root, "api"), "/api").map(entryPattern);
  const missing = routes.filter(
    (route) => !patterns.some((pattern) => pattern.test(route))
  );
  assert.deepEqual(missing, []);
});
