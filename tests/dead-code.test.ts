/*
 * Regresión de código muerto (29 dic 2026): el acceso demo anterior a
 * Google, la página Quest.tsx huérfana y los hooks sin uso se
 * retiraron; este test impide que vuelvan sin que nadie lo note.
 * Las sesiones demo heredadas (provider "demo") sí se conservan:
 * quien aún tenga una puede salir y entrar con Google.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("código muerto retirado", () => {
  test("ficheros huérfanos fuera del repo", () => {
    for (const p of [
      "src/pages/Quest.tsx",
      "src/hooks/useLocalStorage.ts",
      "src/hooks/useDebouncedCallback.ts",
    ]) {
      expect(existsSync(join(root, p)), p).toBe(false);
    }
  });

  test("sin rastro del login demo en web, servidor ni iOS", () => {
    for (const p of [
      "src/pages/Login.tsx",
      "src/services/api.ts",
      "src/stores/AuthStore.ts",
      "server/app.ts",
      "server/auth.ts",
      "server/dtos.ts",
      "server/openapi.ts",
      "ios/HSTQuest/Views/LoginView.swift",
      "ios/HSTQuest/Services/APIClient.swift",
      "ios/HSTQuest/AppState.swift",
    ]) {
      const src = read(p);
      expect(src, p).not.toMatch(/loginDemo|signInDemo|demoEnabled|auth\/demo|demo-name/);
    }
  });
});
