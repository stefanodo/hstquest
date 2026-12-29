/*
 * Entradas serverless de Vercel (29 dic 2026).
 *
 * En Vercel cada fichero de api/ es una función y un [param] cubre un
 * único segmento: una ruta de Express sin su entrada en api/ nunca
 * llega al servidor y Vercel responde su propio 404 NOT_FOUND (pasó
 * con una ruta de dos segmentos bajo /api/auth). Este test genérico
 * exige una entrada por cada ruta de server/app.ts, con [param]
 * cubriendo un único segmento. Se conserva tras revertir el login
 * por redirect porque protege todas las rutas, no solo aquella.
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
  assert.ok(routes.includes("/api/auth/google"));
  const patterns = apiEntries(join(root, "api"), "/api").map(entryPattern);
  const missing = routes.filter(
    (route) => !patterns.some((pattern) => pattern.test(route))
  );
  assert.deepEqual(missing, []);
});
